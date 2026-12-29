import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import '../scripts/build-staging.mjs';
const {default:worker,stagingCheck,stagingRequest}=await import('../src/staging-entry.js');
test('Staging resources are isolated and local development has no remote bindings',()=>{
 const read=file=>JSON.parse(readFileSync(file,'utf8'));
 const s=read('wrangler.staging.jsonc'),p=read('wrangler.jsonc');
 assert.equal(s.name,'gestaltholic-staging');
 assert.equal(s.main,'src/staging-entry.js');
 assert.deepEqual(s.vars,{
  "ENVIRONMENT": "staging",
  "STAGING_ACCESS_ISSUER": "https://soft-breeze-038e.cloudflareaccess.com",
  "STAGING_ACCESS_EMAILS": "gestaltholic@gmail.com",
  "STAGING_ACCESS_AUDIENCE": "e4777024467eb8e677b8e700405b82754d278250eac73d788ba20ee95c67ba7a"
});
 assert.notEqual(s.vars.STAGING_ACCESS_AUDIENCE,p.vars.ACCESS_AUDIENCE);
 assert.deepEqual(s.d1_databases,[{binding:'DB',database_name:'gestaltholic-staging-db',database_id:'2e899aa4-78b2-49ea-be77-529236befe2a',migrations_dir:'migrations'}]);
 assert.deepEqual(s.r2_buckets,[{binding:'MEDIA',bucket_name:'gestaltholic-staging-media',jurisdiction:'eu'}]);
 assert.equal(p.r2_buckets.length,1);
 assert.equal(p.r2_buckets[0].bucket_name,'gestaltholic-media');
 assert.equal(p.d1_databases.length,1);
 assert.notEqual(p.d1_databases[0].database_id,s.d1_databases[0].database_id);
 assert.equal(s.workers_dev,false);
 assert.equal(s.preview_urls,false);
 assert.deepEqual(s.routes,[{pattern:'staging.gestaltholic.com',custom_domain:true}]);
 assert.deepEqual(s.triggers,{crons:['*/5 * * * *']});
 assert.deepEqual(s.assets,{directory:'./public',binding:'ASSETS',run_worker_first:true});
});
test('Staging rejects public handlers and unconfigured scheduled delivery',async()=>{
 await worker.scheduled({cron:'*/5 * * * *',scheduledTime:Date.now()},{ENVIRONMENT:'staging'});
 for(const path of ['/','/admin/','/booking','/api/webhooks/resend']){
  assert.equal((await worker.fetch(new Request('https://example.invalid'+path))).status,404);
 }
});


import {scheduleFixture} from '../scripts/schedule-fixture.mjs';
test('Staging checks require separate Access settings and valid identity before storage',async t=>{
 const f=await scheduleFixture(stagingCheck);
 t.after(()=>f.sql.close());
 const options={base:'https://staging.gestaltholic.com'};
 const check=(extra={})=>f.send('/status',undefined,{...options,...extra});
 const e=f.env;
 e.ENVIRONMENT='staging';
 let calls=0;
 e.MEDIA={head:async()=>{calls++;return null;}};
 assert.equal((await check()).status,403);
 Object.assign(e,{STAGING_ACCESS_ISSUER:e.ACCESS_ISSUER,STAGING_ACCESS_EMAILS:e.ACCESS_ADMIN_EMAILS,STAGING_ACCESS_AUDIENCE:'2'.repeat(64)});
 assert.equal((await check()).status,403);
 e.STAGING_ACCESS_AUDIENCE=e.ACCESS_AUDIENCE;
 assert.equal((await check({headers:{'Cf-Access-Jwt-Assertion':''}})).status,403);
 assert.equal((await check({method:'POST'})).status,404);
 assert.equal((await f.send('/status')).status,404);
 assert.equal((await check()).status,503);
 assert.equal(calls,0);
 f.sql.exec(readFileSync('scripts/news-schema.sql','utf8'));
 const r=await check();
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{schema:13,newsTable:true,r2Head:true});
 assert.equal(calls,1);
 e.MEDIA.head=()=>{throw Error('internal detail');};
 const failed=await check();
 assert.equal(failed.status,503);
 assert.equal(await failed.text(),'');
});

import {appointmentFixture,pageHeaders} from '../scripts/appointment-fixture.mjs';
import {appointmentRequest} from '../src/appointments-entry.js';
test('Access-protected staging supports a complete customer lifecycle with draft consent',async t=>{
 const base='https://staging.gestaltholic.com';
 let active=false,token;
 const f=await appointmentFixture((r,e,keys,google)=>{
  if(!active){
   token=r.headers.get('Cf-Access-Jwt-Assertion');
   return appointmentRequest(r,e,keys,google);
  }
  return stagingRequest(r,e,keys,google);
 });
 t.after(()=>f.sql.close());
 const e=f.env;
 active=true;
 assert.equal((await f.send('/booking',undefined,{base})).status,404);
 Object.assign(e,{ENVIRONMENT:'staging',STAGING_ACCESS_ISSUER:e.ACCESS_ISSUER,
  STAGING_ACCESS_EMAILS:e.ACCESS_ADMIN_EMAILS,STAGING_ACCESS_AUDIENCE:e.ACCESS_AUDIENCE});
 assert.equal((await f.send('/booking',undefined,{base})).status,503);
 Object.assign(e,{STAGING_TEST_EMAILS:'alice@preview.local,schedule@preview.local',
  STAGING_GOOGLE_CLIENT_ID:'staging-client',STAGING_GOOGLE_CLIENT_SECRET:'fixture',
  STAGING_RATE_LIMIT_SECRET:'x'.repeat(40)});
 for(const path of ['/','/booking','/booking-client.js','/admin/','/api/booking/snapshot']){
  assert.equal((await f.alice(path,undefined,{base})).status,403);
  assert.equal((await f.send(path)).status,404);
 }
 const send=(path,data,extra={})=>f.alice(path,data,{base,headers:{
  'Cf-Access-Jwt-Assertion':token,...pageHeaders('alice'),...extra}});
 const target='/admin/?lang=en&day=2026-12-30';
 const gate=await send(target,undefined,{Cookie:''});
 assert.equal(gate.status,303);
 const hint=gate.headers.get('Set-Cookie');
 assert.match(hint,/__Host-gest_schedule=en\.2026-12-30; Path=\/; Secure; HttpOnly; SameSite=Lax; Max-Age=600/);
 const {scheduleReturn}=await import('../src/staging-entry.js');
 const admin={email:e.ACCESS_ADMIN_EMAILS,role:'admin'};
 const destination=(Cookie,user=admin)=>scheduleReturn(new Request(base,{headers:{Cookie}}),admin,user);
 assert.equal(destination(hint.split(';')[0]),target);
 assert.equal(destination(hint,{...admin,role:'customer'}),'/account/');
 assert.equal(destination(hint,{...admin,email:'other@preview.local'}),'/account/');
 for(const value of ['en.2026-02-30','//example.org','en.2026-12-30&next=evil',''])
  assert.equal(destination('__Host-gest_schedule='+value),'/account/');
 const failed=await send('/api/auth/google/callback',undefined,{Cookie:hint.split(';')[0]});
 assert.equal(failed.headers.get('Location'),'/account/?error=google');
 assert.match(failed.headers.get('Set-Cookie'),/__Host-gest_schedule=;/);
 const start=await send('/api/auth/google/start');
 const redirect=new URL(start.headers.get('location'));
 assert.equal(redirect.searchParams.get('client_id'),'staging-client');
 assert.equal(redirect.searchParams.get('redirect_uri'),base+'/api/auth/google/callback');
 assert.match(start.headers.get('set-cookie'),/Secure/);
 for(const path of ['/','/booking','/account/','/terms','/privacy']){
  const res=await send(path);
  assert.equal(res.status,200,path);
  assert.match(await res.text(),/STAGING/);
 }
 assert.equal((await f.send('/admin/',undefined,{base})).status,200);
 assert.equal((await send('/admin/')).status,403);
 for(const path of ['/api/auth/email/start','/api/webhooks/resend','/api/booking/preferences'])
  assert.ok((await send(path,{})).status>=400);
 Object.assign(e,{STAGING_RESEND_API_KEY:'re_'+crypto.randomUUID(),STAGING_MAIL_START:String(Math.floor(Date.now()/1000)-1)});
 const html=await (await send('/booking')).text();
 assert.match(html,/Test email enabled/);
 assert.match(html,/id="notificationPreferences"/);
 const preferences={email_notifications:true,reminder_notifications:true,language:'ru',consent:true};
 assert.equal((await send('/api/booking/preferences',{...preferences,consent:false})).status,400);
 assert.equal((await send('/api/booking/preferences',preferences)).status,200);
 const [first,next]=(await (await send('/api/booking/snapshot')).json()).slots;
 const form={slot_id:first.id,terms_language:'en',accept_terms:true,confirm_adult:true};
 const create='/api/booking/create';
 assert.ok((await send(create,form,{Origin:'https://gestaltholic.com'})).status>=400);
 e.STAGING_TEST_EMAILS='other@preview.local';
 assert.ok((await send(create,form)).status>=400);
 e.STAGING_TEST_EMAILS='alice@preview.local';
 const result=await send(create,form);
 assert.equal(result.status,201);
 const {id}=await result.json();
 assert.equal((await send('/api/booking/reschedule',{appointment_id:id,slot_id:next.id})).status,200);
 assert.equal((await send('/api/booking/cancel',{appointment_id:id})).status,200);
 assert.equal(f.sql.prepare('SELECT status FROM appointments WHERE id=?').get(id).status,'cancelled');
});

const {dispatchStaging}=await import('../src/staging-mail.js');
const {mailFixture}=await import('../scripts/mail-fixture.mjs');
async function queue(t,language='ka'){
 const f=await mailFixture();
 t.after(()=>f.sql.close());
 f.sql.exec("INSERT INTO notification_admin_recipients VALUES('schedule@preview.local','en',1,1,1)");
 const now=Math.floor(Date.now()/1000);
 const env={ENVIRONMENT:'staging',DB:f.env.DB,STAGING_RESEND_API_KEY:'re_'+crypto.randomUUID(),
  STAGING_MAIL_START:String(now-10),STAGING_ACCESS_EMAILS:'schedule@preview.local',
  STAGING_TEST_EMAILS:'alice@preview.local,schedule@preview.local'};
 const post=(path,data)=>f.alice('/api/booking/'+path,data,{headers:pageHeaders('alice')});
 const pref=on=>post('preferences',{language,email_notifications:on,reminder_notifications:on,consent:on});
 assert.equal((await pref(true)).status,200);
 const [first,next]=(await (await f.alice('/api/booking/snapshot')).json()).slots;
 const created=await post('create',{slot_id:first.id,accept_terms:true,confirm_adult:true,terms_language:'en'});
 assert.equal(created.status,201);
 const {id}=await created.json();
 const messages=[],keys=[];
 const provider=async(url,options)=>{
  assert.equal(url,'https://api.resend.com/emails');
  assert.equal(options.headers.authorization,'Bearer '+env.STAGING_RESEND_API_KEY);
  assert.match(options.headers['Idempotency-Key'],/^staging:[a-f0-9]{64}$/);
  keys.push(options.headers['Idempotency-Key']);
  messages.push(JSON.parse(options.body));
  return Response.json({id:crypto.randomUUID()});
 };
 const tick=(time=now+10)=>dispatchStaging(env,time,provider);
 return {env,now,first,next,post,id,messages,keys,tick,pref,sql:f.sql};
}
test('Staging sends localized confirmation, move and cancellation once each to customer and admin',async t=>{
 const {tick,messages,post,id,next}=await queue(t,'ru');
 await tick();await tick();
 assert.equal(messages.length,2);
 assert.equal((await post('reschedule',{appointment_id:id,slot_id:next.id})).status,200);
 await tick();
 assert.equal((await post('cancel',{appointment_id:id})).status,200);
 await tick();await tick(next.starts_at-3600);
 assert.equal(messages.length,6);
 for(const m of messages){
  assert.equal(m.from,'hello@gestaltholic.com');
  assert.match(m.subject,/^\[STAGING\]/);
  assert.doesNotMatch(m.text,/alice|individual|@preview|appointment_id/);
  if(m.to[0]==='alice@preview.local')assert.doesNotMatch(m.text,/\d\d:\d\d|admin\//);
  else {
   assert.match(m.text,/Tbilisi time/);
   assert.match(m.text,/https:\/\/staging.gestaltholic.com\/admin\/\?lang=en&day=/);
   assert.ok(m.text.includes(m.text.includes('new appointment')?'10:00–11:00':'11:30–12:30'));
  }
  assert.match(m.text,m.to[0]==='alice@preview.local'?/[а-я]/i:/appointment/);
 }
});
test('Opted-in Georgian reminders at 24h and 1h, no duplicates',async t=>{
 const {first,messages,tick}=await queue(t);
 await tick();
 for(const offset of [86400,3600]){
  await tick(first.starts_at-offset);await tick(first.starts_at-offset);
 }
 assert.equal(messages.length,4);
 for(const m of messages.slice(2)){
  assert.deepEqual(m.to,['alice@preview.local']);
  assert.match(m.text,/[ა-ჰ]/);
 }
});
test('No network for wrong environment, missing credentials, expired window, stale or unauthorized mail',async t=>{
 const {env,now,tick,messages}=await queue(t);
 for(const change of [{ENVIRONMENT:'production'},{STAGING_MAIL_START:''},{STAGING_RESEND_API_KEY:''},
  {STAGING_MAIL_START:String(now-8*86400)},{STAGING_TEST_EMAILS:'*'}]){
  assert.deepEqual(await dispatchStaging({...env,...change},now+10,()=>assert.fail()),{processed:0});
 }
 env.STAGING_MAIL_START=String(now+5);
 await tick();
 assert.equal(messages.length,0);
});
test('Recheck both recipient lists and withdrawn consent at delivery time',async t=>{
 const {env,tick,messages}=await queue(t);
 env.STAGING_TEST_EMAILS='schedule@preview.local';
 env.STAGING_ACCESS_EMAILS='else@preview.local';
 await tick();
 assert.equal(messages.length,0);
 const other=await queue(t);
 await other.pref(false);await other.tick();
 assert.deepEqual(other.messages.map(m=>m.to),[['schedule@preview.local']]);
});
test('Temporary provider errors retry with stable keys',async t=>{
 const {env,now,sql,tick,messages,keys}=await queue(t);
 const attempted=[];
 await dispatchStaging(env,now+10,async(_,options)=>{attempted.push(options.headers['Idempotency-Key']);return new Response(null,{status:429});});
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE status='retry'").get().n,2);
 await tick(now+80);
 assert.deepEqual(keys.sort(),attempted.sort());
 assert.equal(messages.length,2);
});

test('Staging admin mail uses the Tbilisi calendar day in all supported languages',async()=>{
 const {stagingMessage}=await import('../src/staging-mail.js');
 const starts_at=Date.parse('2026-12-29T21:00:00Z')/1000;
 for(const language of ['ka','en','ru']){
  const {body}=stagingMessage({audience:'admin',language,starts_at,ends_at:starts_at+3600},{body:'Update'});
  assert.ok(body.includes('01:00–02:00'));
  assert.ok(body.includes('?lang='+language+'&day=2026-12-30'));
 }
});

test('Staging public metadata and sitemap stay on staging with indexing disabled', async () => {
 const {googleRequest}=await import('../.staging-app/google-entry.js');
 const origin='https://staging.gestaltholic.com';
 const env={...JSON.parse(readFileSync('wrangler.jsonc','utf8')).vars,
  GOOGLE_CLIENT_ID:'fixture', GOOGLE_CLIENT_SECRET:'fixture', AUTH_RATE_LIMIT_SECRET:'x'.repeat(36),
  DB:{prepare(){throw Error('offline');}}};
 const get=async path=>{
  const response=await googleRequest(new Request(origin+path),env);
  assert.equal(response.status,200);
  assert.equal(response.headers.get('X-Robots-Tag'),'noindex, nofollow');
  return response.text();
 };
 const xml=await get('/sitemap.xml');
 const urls=[...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
 assert.equal(urls.length,6);
 for(const page of ['/','/services']) for(const lang of ['ka','en','ru']){
  const path=page+'?lang='+lang;
  assert.ok(urls.includes(origin+path));
  const html=await get(path);
  assert.ok(html.includes('rel="canonical" href="'+origin+path+'"'));
  assert.ok(!html.includes('href="https://gestaltholic.com'));
 }
});
