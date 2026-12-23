import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import worker from '../src/staging-entry.js';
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
 assert.equal(s.assets,undefined);
});
test('Staging has no public handlers or scheduled jobs',async()=>{
 assert.equal(worker.scheduled,undefined);
 for(const path of ['/','/admin/','/booking','/api/webhooks/resend']){
  assert.equal((await worker.fetch(new Request('https://example.invalid'+path))).status,404);
 }
});

import {stagingCheck} from '../src/staging-entry.js';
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
