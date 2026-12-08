import { emailMode, sesReady, sendTestCode } from './ses.js';
import { base64url, verifyGoogleToken } from './google.js';
const enc=new TextEncoder();
const now=()=>Math.floor(Date.now()/1000);
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
const hash=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
const origins=new Set(['http://127.0.0.1:8787','http://localhost:8787']);
const cookie=(name,v,age)=>`gest_local_${name}=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}`;
const read=(r,name)=>{const v=(r.headers.get('Cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(`gest_local_${name}=`))?.split('=')[1];return /^[a-f0-9]{64}$/.test(v||'')?v:null;};
const json=(obj,status=200,cookies=[])=>response(JSON.stringify(obj),status,{'Content-Type':'application/json; charset=utf-8'},cookies);
function response(body,status,headers={},cookies=[]){const h=new Headers({'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",...headers});for(const c of cookies)h.append('Set-Cookie',c);return new Response(body,{status,headers:h});}
const redirect=(where,cookies=[])=>response(null,303,{Location:where},cookies);
const fail=(status=400)=>json({error:status===429?'Too many attempts. Try again later.':'Sign-in could not complete.'},status);
const emailOf=v=>{if(typeof v!=='string')return null;const s=v.trim().toLowerCase();return s.length<=254&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)?s:null;};
const query=(env,sql,...args)=>env.DB.prepare(sql).bind(...args);
const enabled=env=>!!(env.GOOGLE_CLIENT_ID?.trim()&&env.GOOGLE_CLIENT_SECRET?.trim());
async function limit(env,key,max,seconds){const t=now(),d=await hash(key);const row=await query(env,`INSERT INTO auth_limits(key,hits,expires_at) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN expires_at<=? THEN 1 ELSE hits+1 END,expires_at=CASE WHEN expires_at<=? THEN excluded.expires_at ELSE expires_at END RETURNING hits`,d,t+seconds,t,t).first();return row.hits<=max;}
async function prune(env){const t=now();await env.DB.batch(['auth_sessions','auth_email_challenges','auth_google_states','auth_google_pending','auth_limits'].map(table=>query(env,`DELETE FROM ${table} WHERE expires_at<=?`,t)));}
export async function current(r,env){const v=read(r,'session');if(!v)return null;return query(env,'SELECT u.id,u.email,u.role FROM auth_sessions s JOIN auth_users u ON u.id=s.user_id WHERE s.digest=? AND s.expires_at>? AND u.disabled=0',await hash(v),now()).first();}
async function signIn(r,env,user){const old=read(r,'session'),v=random();await env.DB.batch([...(old?[query(env,'DELETE FROM auth_sessions WHERE digest=?',await hash(old))]:[]),query(env,'INSERT INTO auth_sessions(digest,user_id,expires_at) VALUES(?,?,?)',await hash(v),user.id,now()+43200)]);return cookie('session',v,43200);}
async function pending(r,env){const v=read(r,'pending');return v?query(env,'SELECT * FROM auth_google_pending WHERE digest=? AND expires_at>?',await hash(v),now()).first():null;}
function code(){const a=new Uint32Array(1);do{crypto.getRandomValues(a);}while(a[0]>=4294000000);return String(a[0]%1000000).padStart(6,'0');}
async function body(r,url){if(r.headers.get('Origin')!==url.origin||r.headers.get('Content-Type')?.split(';')[0]!=='application/json')return null;const text=await r.text();if(text.length>2048)return null;try{const x=JSON.parse(text);return x&&typeof x==='object'?x:null;}catch{return null;}}
// This module is deliberately limited to loopback development. No email delivery or production auth until a separate review.
export async function authRoutes(r,env,fetcher=(...a)=>globalThis.fetch(...a)){
 const u=new URL(r.url),p=u.pathname;
 if(env.ENVIRONMENT!=='local'||!origins.has(u.origin))return null;
 if(!p.startsWith('/api/auth/')&&p!=='/api/admin/me')return null;
 try{
  if(p==='/api/auth/status'&&r.method==='GET')return json({google:enabled(env),emailMode:emailMode(env),pending:!!await pending(r,env),user:await current(r,env)});
  if(p==='/api/admin/me'&&r.method==='GET'){const user=await current(r,env);return user?.role==='admin'?json({user}):fail(user?403:401);}
  if(p==='/api/auth/google/start'&&r.method==='GET'){
   if(!enabled(env))return fail(503);
   if(!await limit(env,'google:start',20,600))return fail(429);
   await prune(env);const state=random(),verifier=random(),nonce=random();
   await query(env,'INSERT INTO auth_google_states VALUES(?,?,?,?)',await hash(state),verifier,nonce,now()+600).run();
   const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier))));
   const g=new URL('https://accounts.google.com/o/oauth2/v2/auth');g.search=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID.trim(),redirect_uri:u.origin+'/api/auth/google/callback',response_type:'code',scope:'openid email',state,nonce,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account'}).toString();
   return redirect(g.href,[cookie('state',state,600),cookie('pending','',0)]);
  }
  if(p==='/api/auth/google/callback'&&r.method==='GET'){
   const clear=cookie('state','',0),bad=()=>redirect('/account/?error=google',[clear,cookie('pending','',0)]);
   const state=read(r,'state');if(!enabled(env)||!state||state!==u.searchParams.get('state')||!u.searchParams.get('code')||u.searchParams.has('error'))return bad();
   const row=await query(env,'DELETE FROM auth_google_states WHERE digest=? AND expires_at>? RETURNING verifier,nonce',await hash(state),now()).first();if(!row)return bad();
   try{
    const res=await fetcher('https://oauth2.googleapis.com/token',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:u.searchParams.get('code'),client_id:env.GOOGLE_CLIENT_ID.trim(),client_secret:env.GOOGLE_CLIENT_SECRET.trim(),redirect_uri:u.origin+'/api/auth/google/callback',grant_type:'authorization_code',code_verifier:row.verifier}).toString()});
    if(!res.ok)return bad();const {id_token}=await res.json();const g=await verifyGoogleToken(id_token,env.GOOGLE_CLIENT_ID.trim(),row.nonce,fetcher);
    const user=await query(env,'SELECT u.* FROM auth_google g JOIN auth_users u ON u.id=g.user_id WHERE g.subject=?',g.subject).first();
    if(user){if(user.disabled||user.email!==g.email)return bad();return redirect('/account/',[clear,cookie('pending','',0),await signIn(r,env,user)]);}
    const v=random();await query(env,'INSERT INTO auth_google_pending VALUES(?,?,?,?)',await hash(v),g.subject,g.email,now()+600).run();return redirect('/account/?link=google',[clear,cookie('pending',v,600)]);
   }catch{console.warn('[Gestaltholic auth] Google callback failed');return bad();}
  }
  if(r.method!=='POST')return fail(405);
  const b=await body(r,u);if(!b)return fail(403);
  if(p==='/api/auth/logout'){
   const s=read(r,'session');if(s)await query(env,'DELETE FROM auth_sessions WHERE digest=?',await hash(s)).run();
   return json({ok:true},200,['session','pending','challenge','state'].map(k=>cookie(k,'',0)));
  }
  if(p==='/api/auth/email/start'){
   const email=emailOf(b.email);if(!email)return fail();const mode=emailMode(env);if(mode==='unavailable'||(mode==='ses-test'&&!sesReady(env)))return fail(503);if(mode==='ses-test'&&email!==env.SES_TEST_RECIPIENT)return fail(403);const link=await pending(r,env);if(link&&link.email!==email)return fail();
   if(!await limit(env,'email:all',30,600)||!await limit(env,'email:'+email,4,600))return fail(429);
   await prune(env);const t=random(),otp=code();const old=read(r,'challenge');if(old)await query(env,'DELETE FROM auth_email_challenges WHERE digest=?',await hash(old)).run();
   await query(env,'INSERT INTO auth_email_challenges(digest,email,proof,expires_at) VALUES(?,?,?,?)',await hash(t),email,await hash(mode+':'+t+':'+otp),now()+600).run();
   if(mode==='ses-test'){
    try{await sendTestCode(env,email,otp,fetcher);}catch{await query(env,'DELETE FROM auth_email_challenges WHERE digest=?',await hash(t)).run();return fail(503);}
    return json({ok:true},200,[cookie('challenge',t,600)]);
   }
   return json({ok:true,localPreviewCode:otp},200,[cookie('challenge',t,600)]);
  }
  if(p==='/api/auth/email/verify'){
   const email=emailOf(b.email),t=read(r,'challenge');if(!email||!t||typeof b.code!=='string'||!/^\d{6}$/.test(b.code))return fail();
   if(!await limit(env,'verify:all',60,600)||!await limit(env,'verify:'+email,15,600))return fail(429);
   const mode=emailMode(env);if(mode==='unavailable'||(mode==='ses-test'&&(!sesReady(env)||email!==env.SES_TEST_RECIPIENT)))return fail(403);
   const digest=await hash(t),proof=await hash(mode+':'+t+':'+b.code);
   const c=await query(env,'DELETE FROM auth_email_challenges WHERE digest=? AND email=? AND proof=? AND expires_at>? AND attempts<5 RETURNING email',digest,email,proof,now()).first();
   if(!c){await query(env,'UPDATE auth_email_challenges SET attempts=attempts+1 WHERE digest=? AND attempts<5',digest).run();return fail();}
   const link=await pending(r,env);if(link&&link.email!==email)return fail();
   await query(env,"INSERT INTO auth_users(id,email,created_at) VALUES(?,?,?) ON CONFLICT(email) DO NOTHING",random(),email,now()).run();
   const user=await query(env,'SELECT * FROM auth_users WHERE email=?',email).first();if(!user||user.disabled)return fail();
   if(link){
    // Unique subject AND user_id prevent silently replacing an existing link.
    const used=await query(env,'DELETE FROM auth_google_pending WHERE digest=? AND expires_at>? RETURNING subject,email',link.digest,now()).first();if(!used||used.email!==email)return fail();
    await query(env,'INSERT INTO auth_google(subject,user_id,created_at) VALUES(?,?,?) ON CONFLICT DO NOTHING',used.subject,user.id,now()).run();
    const linked=await query(env,'SELECT user_id FROM auth_google WHERE subject=?',used.subject).first();if(linked?.user_id!==user.id)return fail();
   }
   return json({ok:true,user:{email:user.email,role:user.role}},200,[await signIn(r,env,user),cookie('challenge','',0),cookie('pending','',0)]);
  }
  return fail(404);
 }catch{console.warn('[Gestaltholic auth] local request failed');return fail(503);}
}
