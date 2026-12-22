import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import worker from '../src/staging-entry.js';
test('Staging resources are isolated and local development has no remote bindings',()=>{
 const read=file=>JSON.parse(readFileSync(file,'utf8'));
 const s=read('wrangler.staging.jsonc'),p=read('wrangler.jsonc');
 assert.equal(s.name,'gestaltholic-staging');
 assert.equal(s.main,'src/staging-entry.js');
 assert.deepEqual(s.vars,{ENVIRONMENT:'staging'});
 assert.deepEqual(s.d1_databases,[{binding:'DB',database_name:'gestaltholic-staging-db',database_id:'2e899aa4-78b2-49ea-be77-529236befe2a',migrations_dir:'migrations'}]);
 assert.deepEqual(s.r2_buckets,[{binding:'MEDIA',bucket_name:'gestaltholic-staging-media',jurisdiction:'eu'}]);
 assert.equal(p.r2_buckets.length,1);
 assert.equal(p.r2_buckets[0].bucket_name,'gestaltholic-media');
 assert.equal(p.d1_databases.length,1);
 assert.notEqual(p.d1_databases[0].database_id,s.d1_databases[0].database_id);
 assert.equal(s.workers_dev,false);
 assert.equal(s.preview_urls,false);
 assert.deepEqual(s.routes,[]);
 assert.deepEqual(s.triggers,{crons:[]});
 assert.equal(s.assets,undefined);
});
test('Staging has no public handlers or scheduled jobs',async()=>{
 assert.equal(worker.scheduled,undefined);
 for(const path of ['/','/admin/','/booking','/api/webhooks/resend']){
  assert.equal((await worker.fetch(new Request('https://example.invalid'+path))).status,404);
 }
});
