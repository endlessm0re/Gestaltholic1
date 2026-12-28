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
 assert.deepEqual(s.triggers,{crons:[]});
 assert.deepEqual(s.assets,{directory:'./public',binding:'ASSETS',run_worker_first:true});
});
test('Staging has no public handlers or scheduled jobs',async()=>{
 assert.equal(worker.scheduled,undefined);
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
