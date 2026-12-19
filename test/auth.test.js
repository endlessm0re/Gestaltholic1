import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import worker from '../src/worker.js';
import { authRoutes } from '../src/auth.js';
import { base64url } from '../src/google.js';
const origin='http://127.0.0.1:8787';
const hash=async value=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))).toString('hex');
function fixture(){const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const n of ['0001_foundation','0002_auth','0003_booking','0004_notifications','0005_performance','0006_admin_availability','0007_production_booking','0008_production_notifications'])sql.exec(readFileSync(new URL(`../migrations/${n}.sql`,import.meta.url),'utf8'));const DB={prepare(q){return {bind(...a){return {first:async()=>sql.prepare(q).get(...a)||null,run:async()=>sql.prepare(q).run(...a)}}}},async batch(items){sql.exec('BEGIN');try{const out=[];for(const i of items)out.push(await i.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};return {sql,env:{DB,ENVIRONMENT:'local',GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-secret',ASSETS:{fetch:async()=>new Response('demo')}}};}
function browser(env,handler=(r,e)=>worker.fetch(r,e),base=origin){const cookies=new Map();return {cookies,async req(path,data,headers={}){const h=new Headers({Cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join('; '),...headers});if(new URL(base).protocol==='https:'&&!h.has('CF-Connecting-IP'))h.set('CF-Connecting-IP','198.51.100.10');if(data!==undefined){if(!h.has('Origin'))h.set('Origin',base);h.set('Content-Type','application/json');}const r=await handler(new Request(base+path,{method:data===undefined?'GET':'POST',headers:h,body:data===undefined?undefined:JSON.stringify(data)}),env);for(const c of r.headers.getSetCookie()){const [k,v]=c.split(';')[0].split('=');if(v)cookies.set(k,v);else cookies.delete(k);}return r;}};}
async function login(b,email='customer@example.test'){const start=await b.req('/api/auth/email/start',{email});assert.equal(start.status,200);const {localPreviewCode}=await start.json();assert.match(localPreviewCode,/^\d{6}$/);return b.req('/api/auth/email/verify',{email,code:localPreviewCode});}
test('email login, session rotation, logout and server-side role enforcement',async()=>{const {env,sql}=fixture();const b=browser(env);assert.equal((await b.req('/admin/')).status,303);assert.equal((await b.req('/api/admin/me')).status,401);assert.equal((await login(b)).status,200);assert.equal((await b.req('/api/admin/me')).status,403);assert.equal((await b.req('/admin/')).status,403);assert.equal((await (await b.req('/api/auth/status')).json()).user.role,'customer');sql.prepare("UPDATE auth_users SET role='admin' WHERE email=?").run('customer@example.test');assert.equal((await b.req('/admin/')).status,200);assert.equal((await b.req('/api/admin/me')).status,200);const old=b.cookies.get('gest_local_session');assert.equal((await login(b)).status,200);assert.notEqual(b.cookies.get('gest_local_session'),old);assert.equal(sql.prepare('SELECT count(*) AS n FROM auth_sessions').get().n,1);await b.req('/api/auth/logout',{});assert.equal((await b.req('/admin/')).status,303);assert.equal(sql.prepare('SELECT count(*) AS n FROM auth_sessions').get().n,0);});
test('cross-origin POST, replay and attempts are rejected',async()=>{const {env}=fixture();const b=browser(env);assert.equal((await b.req('/api/auth/email/start',{email:'a@example.test'},{Origin:'https://other.test'})).status,403);const email='a@example.test',start=await b.req('/api/auth/email/start',{email}),{localPreviewCode:code}=await start.json();const challenge=b.cookies.get('gest_local_challenge');const other=browser(env);assert.equal((await other.req('/api/auth/email/verify',{email,code})).status,400);assert.equal((await b.req('/api/auth/email/verify',{email,code})).status,200);b.cookies.set('gest_local_challenge',challenge);assert.equal((await b.req('/api/auth/email/verify',{email,code})).status,400);const s=await b.req('/api/auth/email/start',{email});const correct=(await s.json()).localPreviewCode;for(let i=0;i<5;i++)assert.equal((await b.req('/api/auth/email/verify',{email,code:correct==='000000'?'111111':'000000'})).status,400);assert.equal((await b.req('/api/auth/email/verify',{email,code:correct})).status,400);});
test('rate limits and expired or disabled sessions fail closed',async()=>{const {env,sql}=fixture();const b=browser(env);for(let i=0;i<4;i++)assert.equal((await b.req('/api/auth/email/start',{email:'limit@example.test'})).status,200);assert.equal((await b.req('/api/auth/email/start',{email:'limit@example.test'})).status,429);await login(b);sql.exec('UPDATE auth_sessions SET expires_at=0');assert.equal((await (await b.req('/api/auth/status')).json()).user,null);await login(b);sql.exec('UPDATE auth_users SET disabled=1');assert.equal((await (await b.req('/api/auth/status')).json()).user,null);});
test('Google PKCE and nonce, first link needs matching email, later sign-in preserves identity',async()=>{const {env,sql}=fixture();const key=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);const jwk=await crypto.subtle.exportKey('jwk',key.publicKey);jwk.kid='k';let nonce='',challenge='',wrongNonce=false;const token=async()=>{const e=new TextEncoder();const h=base64url(e.encode(JSON.stringify({alg:'RS256',kid:'k'})));const n=Math.floor(Date.now()/1000);const p=base64url(e.encode(JSON.stringify({iss:'https://accounts.google.com',aud:'test-client',exp:n+300,iat:n,nonce:wrongNonce?'bad':nonce,sub:'subject-1',email:'a@example.test',email_verified:true})));const sig=base64url(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,e.encode(h+'.'+p))));return h+'.'+p+'.'+sig;};const fetcher=async(url,init)=>{assert.equal(init.redirect,'manual');if(url.endsWith('/token')){const b=new URLSearchParams(init.body);assert.equal(b.get('redirect_uri'),origin+'/api/auth/google/callback');assert.equal(base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.get('code_verifier'))))),challenge);return Response.json({id_token:await token()});}assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs');return Response.json({keys:[jwk]});};const b=browser(env,(r,e)=>authRoutes(r,e,fetcher));const google=async()=>{const start=await b.req('/api/auth/google/start');const g=new URL(start.headers.get('Location'));nonce=g.searchParams.get('nonce');challenge=g.searchParams.get('code_challenge');assert.equal(g.searchParams.get('code_challenge_method'),'S256');const path='/api/auth/google/callback?code=fake&state='+g.searchParams.get('state');const r=await b.req(path);return {r,path};};assert.match((await b.req('/api/auth/google/callback?code=fake&state=bad')).headers.get('Location'),/error/);const first=await google();assert.match(first.r.headers.get('Location'),/link=google/);assert.match((await b.req(first.path)).headers.get('Location'),/error/);await google();assert.equal((await b.req('/api/auth/email/start',{email:'wrong@example.test'})).status,400);assert.equal((await login(b,'a@example.test')).status,200);assert.equal(sql.prepare('SELECT count(*) AS n FROM auth_google').get().n,1);const old=sql.prepare('SELECT id FROM auth_users').get().id;await b.req('/api/auth/logout',{});assert.equal((await google()).r.headers.get('Location'),'/account/');assert.equal((await (await b.req('/api/auth/status')).json()).user.id,old);await b.req('/api/auth/logout',{});wrongNonce=true;assert.match((await google()).r.headers.get('Location'),/error/);});
test('production auth remains unavailable even when credentials exist',async()=>{const {env}=fixture();for(const path of ['/account/','/account/account.js','/api/auth/email/start','/api/auth/google/start','/api/admin/me','/admin/']){const r=await worker.fetch(new Request('https://gestaltholic.com'+path),{...env,ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'false',PRODUCTION_AUTH_ENABLED:'false',PRODUCTION_ADMIN_ENABLED:'false'});assert.equal(r.status,503);assert.doesNotMatch(await r.text(),/localPreviewCode/);}});

const resendEnv=env=>({...env,AUTH_EMAIL_MODE:'resend-test',RESEND_FROM:'hello@gestaltholic.test',RESEND_TEST_RECIPIENT:'gestaltholic@example.test',RESEND_API_KEY:'fake-resend-key'});
const productionEnv=env=>({...env,ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',PRODUCTION_AUTH_ENABLED:'true',PRODUCTION_ADMIN_ENABLED:'false',AUTH_RATE_LIMIT_SECRET:'phase-one-test-rate-limit-key-0123456789'});
async function productionGoogleHarness(env,base,email,expectedCallback,handler=authRoutes){
 const key=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',key.publicKey);jwk.kid='production-test-key';
 let nonce='',challenge='';
 const token=async()=>{const h=base64url(new TextEncoder().encode(JSON.stringify({alg:'RS256',kid:jwk.kid}))),stamp=Math.floor(Date.now()/1000);const p=base64url(new TextEncoder().encode(JSON.stringify({iss:'https://accounts.google.com',aud:'test-client',exp:stamp+300,iat:stamp,nonce,sub:'production-test-subject',email,email_verified:true})));const signature=base64url(new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',key.privateKey,new TextEncoder().encode(h+'.'+p))));return h+'.'+p+'.'+signature;};
 const fetcher=async(url,init)=>{if(url.endsWith('/token')){const params=new URLSearchParams(init.body);assert.equal(params.get('redirect_uri'),expectedCallback);const verifier=params.get('code_verifier');assert.equal(base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)))),challenge);return Response.json({id_token:await token()});}assert.equal(url,'https://www.googleapis.com/oauth2/v3/certs');return Response.json({keys:[jwk]});};
 const client=browser(env,(request,e)=>handler(request,e,fetcher),base);
 return {client,async start(){const response=await client.req('/api/auth/google/start');const authorization=new URL(response.headers.get('Location'));nonce=authorization.searchParams.get('nonce');challenge=authorization.searchParams.get('code_challenge');return {response,authorization};}};
}
test('Resend test delivers only to the designated inbox and does not expose OTP in response',async()=>{
 const {env}=fixture();let calls=0,otp;const e=resendEnv(env);const b=browser(e,(r,x)=>authRoutes(r,x,undefined,async(url,init)=>{calls++;assert.equal(url,'https://api.resend.com/emails');assert.equal(init.method,'POST');assert.equal(init.headers.authorization,'Bearer fake-resend-key');const payload=JSON.parse(init.body);assert.deepEqual(payload.to,['gestaltholic@example.test']);assert.equal(payload.from,'hello@gestaltholic.test');otp=payload.text.match(/\b\d{6}\b/)[0];return Response.json({id:'mock-email-id'});}));
 assert.equal((await b.req('/api/auth/email/start',{email:'other@example.test'})).status,403);assert.equal(calls,0);const start=await b.req('/api/auth/email/start',{email:e.RESEND_TEST_RECIPIENT});assert.equal(start.status,200);assert.deepEqual(await start.json(),{ok:true});assert.equal(calls,1);assert.equal((await b.req('/api/auth/email/verify',{email:e.RESEND_TEST_RECIPIENT,code:otp})).status,200);
});
test('Resend rejection does not leave a usable challenge or fall back to simulated code',async()=>{
 const {env,sql}=fixture();const e=resendEnv(env);const b=browser(e,(r,x)=>authRoutes(r,x,undefined,async()=>new Response('no',{status:403})));const start=await b.req('/api/auth/email/start',{email:e.RESEND_TEST_RECIPIENT});assert.equal(start.status,503);assert.equal((await start.json()).localPreviewCode,undefined);assert.equal(sql.prepare('SELECT count(*) AS n FROM auth_email_challenges').get().n,0);assert.equal(b.cookies.has('gest_local_challenge'),false);
});
test('Resend test requires configuration and rejects unknown modes',async()=>{
 const {env}=fixture();const e=resendEnv(env);delete e.RESEND_API_KEY;const b=browser(e);assert.equal((await b.req('/api/auth/email/start',{email:e.RESEND_TEST_RECIPIENT})).status,503);
 e.RESEND_API_KEY='not-a-mock-key';assert.equal((await b.req('/api/auth/email/start',{email:e.RESEND_TEST_RECIPIENT})).status,503);
 e.RESEND_API_KEY='fake-resend-key';e.AUTH_EMAIL_MODE='unexpected';assert.equal((await b.req('/api/auth/email/start',{email:e.RESEND_TEST_RECIPIENT})).status,503);assert.equal((await (await b.req('/api/auth/status')).json()).emailMode,'unavailable');
});
test('default Resend adapter simulates auth mail without calling the network',async()=>{
 const {env}=fixture(),e=resendEnv(env),original=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('network must not be used');};
 try{const b=browser(e);const r=await b.req('/api/auth/email/start',{email:e.RESEND_TEST_RECIPIENT});assert.equal(r.status,200);assert.deepEqual(await r.json(),{ok:true});assert.equal(calls,0);}
 finally{globalThis.fetch=original;}
});
test('switching from local preview to Resend invalidates preview email challenges',async()=>{
 const {env}=fixture();const b=browser(env,(r,x)=>authRoutes(r,x,async()=>{throw Error('unexpected send');}));const email='gestaltholic@example.test';const {localPreviewCode}=await (await b.req('/api/auth/email/start',{email})).json();Object.assign(env,resendEnv(env));assert.equal((await b.req('/api/auth/email/verify',{email,code:localPreviewCode})).status,400);
});

test('production Google OAuth uses only explicit HTTPS callback URLs and secure host cookies',async()=>{
 const {env,sql}=fixture(),e=productionEnv(env),base='https://gestaltholic.com';
 const harness=await productionGoogleHarness(e,base,'owner@gestaltholic.com',base+'/api/auth/google/callback');
 const {response:start,authorization}=await harness.start();
 assert.equal(start.status,303);
 assert.equal(authorization.searchParams.get('redirect_uri'),base+'/api/auth/google/callback');
 const stateCookie=start.headers.getSetCookie().find(value=>value.startsWith('__Host-gest_state='));
 assert.match(stateCookie,/; Secure;/);assert.match(stateCookie,/; HttpOnly;/);assert.match(stateCookie,/; SameSite=Lax;/);assert.match(stateCookie,/; Path=\//);
 const callback=await harness.client.req('/api/auth/google/callback?code=fake&state='+authorization.searchParams.get('state'));
 assert.equal(callback.status,303);assert.equal(callback.headers.get('Location'),'/account/');
 const session=callback.headers.getSetCookie().find(value=>value.startsWith('__Host-gest_session='));
 assert.ok(session);assert.match(session,/; Secure;/);assert.match(session,/; HttpOnly;/);assert.match(session,/; SameSite=Lax;/);assert.match(session,/; Path=\//);
 assert.equal(sql.prepare("SELECT count(*) n FROM auth_users WHERE email='owner@gestaltholic.com'").get().n,1);
 assert.equal(sql.prepare("SELECT count(*) n FROM auth_google WHERE subject='production-test-subject'").get().n,1);
 assert.equal(sql.prepare("SELECT role FROM auth_users WHERE email='owner@gestaltholic.com'").get().role,'customer');
 assert.equal(sql.prepare('SELECT count(*) n FROM auth_google_pending').get().n,0);
 assert.equal((await harness.client.req('/api/auth/logout',{}, {Origin:'https://attacker.example'})).status,403);
 assert.equal((await harness.client.req('/api/auth/logout',{})).status,200);
 assert.equal(sql.prepare('SELECT count(*) n FROM auth_sessions').get().n,0);

 const www=await productionGoogleHarness(e,'https://www.gestaltholic.com','staff@gestaltholic.com','https://www.gestaltholic.com/api/auth/google/callback');
 const second=await www.start();
 assert.equal(second.authorization.searchParams.get('redirect_uri'),'https://www.gestaltholic.com/api/auth/google/callback');
});

test('production gates fail closed and never expose local email-code authentication',async()=>{
 const {env,sql}=fixture(),disabled={...env,ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'false',PRODUCTION_AUTH_ENABLED:'false',PRODUCTION_ADMIN_ENABLED:'false'};
 for(const path of ['/account/','/api/auth/status','/api/auth/google/start','/api/auth/email/start','/api/admin/me','/admin/'])assert.equal((await worker.fetch(new Request('https://gestaltholic.com'+path),disabled)).status,503);
 const e=productionEnv(env);delete e.AUTH_RATE_LIMIT_SECRET;
 assert.equal((await authRoutes(new Request('https://gestaltholic.com/api/auth/status'),e)).status,503);
 e.AUTH_RATE_LIMIT_SECRET='phase-one-test-rate-limit-key-0123456789';delete e.GOOGLE_CLIENT_SECRET;
 assert.equal((await authRoutes(new Request('https://gestaltholic.com/api/auth/status'),e)).status,503);
 e.GOOGLE_CLIENT_SECRET='test-secret';e.AUTH_EMAIL_MODE='local-preview';e.RESEND_API_KEY='fake-resend-key';let sends=0;
 const client=browser(e,(request,x)=>authRoutes(request,x,undefined,async()=>{sends++;return Response.json({id:'fake'});}), 'https://gestaltholic.com');
 for(const path of ['/api/auth/email/start','/api/auth/email/verify']){
  const result=await client.req(path,{email:'fictional@example.test',code:'123456'});
  assert.equal(result.status,404);assert.doesNotMatch(await result.text(),/localPreviewCode/);
 }
 assert.equal(sends,0);assert.equal(sql.prepare('SELECT count(*) n FROM auth_users').get().n,0);
 const localCookie=new Request('https://gestaltholic.com/api/auth/status',{headers:{Cookie:'gest_local_session='+'a'.repeat(64)}});
 assert.equal((await (await authRoutes(localCookie,e)).json()).user,null);
 assert.equal((await worker.fetch(new Request('https://preview.gestaltholic.com/api/auth/google/start'),e)).status,503);
});

test('enabled production auth serves only the account surface and OAuth on allowed domains',async()=>{
 const {env}=fixture(),e=productionEnv(env);let assets=0;e.ASSETS={fetch:async request=>{assets++;return new Response('account asset: '+new URL(request.url).pathname);}};
 for(const base of ['https://gestaltholic.com','https://www.gestaltholic.com']){
  const account=await worker.fetch(new Request(base+'/account/'),e);
  assert.equal(account.status,200);assert.match(await account.text(),/account asset: \/account\//);
  const start=await worker.fetch(new Request(base+'/api/auth/google/start',{headers:{'CF-Connecting-IP':'203.0.113.25'}}),e);
  assert.equal(start.status,303);
  assert.equal(new URL(start.headers.get('Location')).searchParams.get('redirect_uri'),base+'/api/auth/google/callback');
  for(const path of ['/account/private','/index.html','/booking.html','/api/booking/slots'])assert.equal((await worker.fetch(new Request(base+path),e)).status,503,path);
  assert.equal((await worker.fetch(new Request(base+'/admin/'),e)).status,503);
 }
 assert.equal(assets,2);
});

test('production Google OAuth refuses fictional test-domain identities',async()=>{
 const {env,sql}=fixture(),e=productionEnv(env),base='https://gestaltholic.com';
 const harness=await productionGoogleHarness(e,base,'admin@example.test',base+'/api/auth/google/callback');
 const {authorization}=await harness.start();
 const callback=await harness.client.req('/api/auth/google/callback?code=fake&state='+authorization.searchParams.get('state'));
 assert.equal(callback.status,303);assert.match(callback.headers.get('Location'),/error=google/);
 assert.equal(sql.prepare('SELECT count(*) n FROM auth_users').get().n,0);
 assert.equal(sql.prepare('SELECT count(*) n FROM auth_google').get().n,0);
});

test('production auth limits requests by Cloudflare client IP and fails closed without it',async()=>{
 const {env}=fixture(),e=productionEnv(env),url='https://gestaltholic.com/api/auth/google/start';
 for(let i=0;i<20;i++){
  const request=new Request(url,{headers:{'CF-Connecting-IP':'203.0.113.17','X-Forwarded-For':'198.51.100.'+i}});
  assert.equal((await authRoutes(request,e)).status,303);
 }
 assert.equal((await authRoutes(new Request(url,{headers:{'CF-Connecting-IP':'203.0.113.17'}}),e)).status,429);
 assert.equal((await authRoutes(new Request(url,{headers:{'CF-Connecting-IP':'203.0.113.18'}}),e)).status,303);
 assert.equal((await authRoutes(new Request(url),e)).status,503);
 const callback='https://gestaltholic.com/api/auth/google/callback';
 for(let i=0;i<40;i++)assert.equal((await authRoutes(new Request(callback,{headers:{'CF-Connecting-IP':'203.0.113.19'}}),e)).status,303);
 assert.equal((await authRoutes(new Request(callback,{headers:{'CF-Connecting-IP':'203.0.113.19'}}),e)).status,429);
});

const productionEmailEnv=env=>({...productionEnv(env),PRODUCTION_EMAIL_ENABLED:'true',
 PRODUCTION_EMAIL_AUTH_ENABLED:'true',RESEND_API_KEY:'re_mock_phase_three_api_key_0123456789',
 RESEND_FROM:'auth@gestaltholic.com',AUTH_OTP_SECRET:'phase-three-otp-hmac-secret-long-enough-123456'});
test('production email OTP is keyed, expiring, rate-limited and never exposed in API responses',async()=>{
 const {env,sql}=fixture(),e=productionEmailEnv(env),base='https://gestaltholic.com';
 let sentCode='',sends=0;
 const mock=async(url,init)=>{
  sends++;assert.equal(url,'https://api.resend.com/emails');assert.equal(init.method,'POST');
  assert.equal(init.headers.authorization,'Bearer '+e.RESEND_API_KEY);
  const payload=JSON.parse(init.body);assert.deepEqual(payload.to,['customer@gestaltholic.com']);assert.match(payload.subject,/შესვლის კოდი/);
  sentCode=payload.text.match(/\b\d{6}\b/)[0];return Response.json({id:'mock-auth-email'});
 };
 const b=browser(e,(request,x)=>authRoutes(request,x,undefined,mock),base);
 const response=await b.req('/api/auth/email/start',{email:'customer@gestaltholic.com',language:'ka'});
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});assert.equal(sends,1);
 const token=b.cookies.get('__Host-gest_challenge'),digest=await hash(token);
 const row=sql.prepare('SELECT email,proof,expires_at,attempts FROM auth_email_challenges WHERE digest=?').get(digest);
 assert.equal(row.email,'customer@gestaltholic.com');assert.equal(row.attempts,0);
 const key=await crypto.subtle.importKey('raw',new TextEncoder().encode(e.AUTH_OTP_SECRET),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 const expected=Buffer.from(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(`email-otp:v1:customer@gestaltholic.com:${token}:${sentCode}`))).toString('hex');
 assert.equal(row.proof,expected);assert.notEqual(row.proof,await hash(`production:${token}:${sentCode}`));
 for(let i=0;i<5;i++)assert.equal((await b.req('/api/auth/email/verify',{email:'customer@gestaltholic.com',code:'000000'})).status,400);
 assert.equal((await b.req('/api/auth/email/verify',{email:'customer@gestaltholic.com',code:sentCode})).status,400);
 assert.equal(sends,1);
 const expired=await b.req('/api/auth/email/start',{email:'customer@gestaltholic.com',language:'ka'});
 assert.equal(expired.status,200);const expiredToken=b.cookies.get('__Host-gest_challenge');
 sql.prepare('UPDATE auth_email_challenges SET expires_at=0 WHERE digest=?').run(await hash(expiredToken));
 assert.equal((await b.req('/api/auth/email/verify',{email:'customer@gestaltholic.com',code:sentCode})).status,400);
 assert.equal((await b.req('/api/auth/email/start',{email:'fake@example.test'})).status,400);
});

test('production email OTP requires all delivery, auth and OTP-secret gates and signs in only after verification',async()=>{
 const {env,sql}=fixture(),e=productionEmailEnv(env),base='https://gestaltholic.com';let sends=0,code='';
 const mock=async(url,init)=>{sends++;code=JSON.parse(init.body).text.match(/\b\d{6}\b/)[0];return Response.json({id:'mock-code'});};
 const client=browser(e,(request,x)=>authRoutes(request,x,undefined,mock),base);
 const missing={...e};delete missing.AUTH_OTP_SECRET;
 assert.equal((await browser(missing,(request,x)=>authRoutes(request,x,undefined,mock),base).req('/api/auth/email/start',{email:'customer@gestaltholic.com'})).status,503);
 const disabled={...e,PRODUCTION_EMAIL_AUTH_ENABLED:'false'};
 assert.equal((await browser(disabled,(request,x)=>authRoutes(request,x,undefined,mock),base).req('/api/auth/email/start',{email:'customer@gestaltholic.com'})).status,404);
 const started=await client.req('/api/auth/email/start',{email:'customer@gestaltholic.com'});
 assert.equal(started.status,200);assert.equal(sends,1);
 const verified=await client.req('/api/auth/email/verify',{email:'customer@gestaltholic.com',code});
 assert.equal(verified.status,200);assert.equal((await verified.json()).user.email,'customer@gestaltholic.com');
 assert.match(verified.headers.getSetCookie().join(';'),/__Host-gest_session=.*Secure/);
 assert.equal(sql.prepare('SELECT count(*) n FROM auth_email_challenges').get().n,0);
});

import {googleRequest} from '../src/google-entry.js';
function signInFixture(){
  const {env,sql}=fixture();
  for(const name of ['0009_blocked_appointment_dates','0010_privacy_controls','0011_adult_eligibility','0012_group_and_attendance_rules','0013_practice_rules'])
    sql.exec(readFileSync(new URL('../migrations/'+name+'.sql',import.meta.url),'utf8'));
  const vars=JSON.parse(readFileSync('wrangler.jsonc')).vars;
  return {sql,e:{...vars,...productionEnv(env),PRODUCTION_PUBLIC_SITE_ENABLED:'true'}};
}
test('Google entry signs in on both domains and revokes sessions',async()=>{
  for(const base of ['https://gestaltholic.com','https://www.gestaltholic.com']){
    const {e,sql}=signInFixture();
    const h=await productionGoogleHarness(e,base,'reader@gestaltholic.com',base+'/api/auth/google/callback',googleRequest);
    const {authorization}=await h.start();
    const path='/api/auth/google/callback?code=fake&state='+authorization.searchParams.get('state');
    assert.equal((await h.client.req(path+'&state=bad')).status,400);
    const r=await h.client.req(path);
    assert.equal(r.headers.get('location'),'/account/');
    const cookie=r.headers.getSetCookie().find(x=>x.startsWith('__Host-gest_session='));
    for(const flag of ['HttpOnly','Secure','SameSite=Lax','Max-Age=43200'])assert.ok(cookie.includes(flag),flag);
    const status=()=>h.client.req('/api/auth/status');
    const s=await status();
    assert.match(s.headers.get('cache-control'),/no-store/);
    assert.equal((await s.json()).user.email,'reader@gestaltholic.com');
    assert.notEqual((await h.client.req(path)).headers.get('location'),'/account/');
    assert.equal((await h.client.req('/api/auth/logout',{}, {Origin:'https://other.example'})).status,403);
    assert.equal((await h.client.req('/api/auth/logout',{})).status,200);
    assert.equal(sql.prepare('SELECT count(*) n FROM auth_sessions').get().n,0);
    assert.equal((await (await status()).json()).user,null);
    sql.exec("UPDATE app_metadata SET value='12' WHERE key='schema_version'");
    assert.equal((await status()).status,503);
  }
});
test('Google registration cannot claim a preexisting administrator by email',async()=>{
  const {e,sql}=signInFixture(),base='https://gestaltholic.com';
  sql.exec("INSERT INTO auth_users(id,email,created_at,role) VALUES('reserved','owner@gestaltholic.com',1,'admin')");
  const h=await productionGoogleHarness(e,base,'owner@gestaltholic.com',base+'/api/auth/google/callback',googleRequest);
  const {authorization}=await h.start();
  const r=await h.client.req('/api/auth/google/callback?code=fake&state='+authorization.searchParams.get('state'));
  assert.notEqual(r.headers.get('location'),'/account/');
  assert.equal(sql.prepare('SELECT count(*) n FROM auth_google').get().n,0);
  assert.equal(sql.prepare('SELECT count(*) n FROM auth_sessions').get().n,0);
});

import {scheduleRequest} from '../src/schedule-entry.js';
test('Schedule entry allows an existing linked Google admin to return without granting admin by email',async()=>{
  const {e,sql}=signInFixture(),base='https://gestaltholic.com';
  e.PRODUCTION_ADMIN_ENABLED='true';
  const email='operator@gestaltholic.com';
  const client=await productionGoogleHarness(e,base,email,base+'/api/auth/google/callback',
    (request,env,fetcher)=>scheduleRequest(request,env,undefined,fetcher));
  async function login(){
    const {authorization}=await client.start();
    return client.client.req('/api/auth/google/callback?code=fake&state='+authorization.searchParams.get('state'));
  }
  assert.equal((await login()).headers.get('location'),'/account/');
  assert.equal(sql.prepare('SELECT role FROM auth_users').get().role,'customer');
  await client.client.req('/api/auth/logout',{});
  sql.exec("UPDATE auth_users SET role='admin'");
  assert.equal((await login()).headers.get('location'),'/account/');
  assert.equal((await (await client.client.req('/api/auth/status')).json()).user.role,'admin');
  assert.equal((await client.client.req('/admin/')).status,403);
  assert.equal((await client.client.req('/api/auth/logout',{})).status,200);
});
