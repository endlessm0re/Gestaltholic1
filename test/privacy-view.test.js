import {test} from 'node:test';
import assert from 'node:assert/strict';
import {recordsFixture} from '../scripts/records-fixture.mjs';
import {scheduleFixture} from '../scripts/schedule-fixture.mjs';
import {finalDocuments} from '../src/appointments-entry.js';
import {runInNewContext} from 'node:vm';
const path='/admin/api/records/privacy/';
test('Privacy page is restricted and draft policy release remains locked',async()=>{
 const {send,alice}=await recordsFixture(),live=await scheduleFixture();
 assert.equal(finalDocuments(),false);
 for(const p of ['/admin/privacy',...['requests','audit','retention','retention-review'].map(x=>path+x)]){
  assert.ok((await live.send(p)).status>=400);
  assert.equal((await alice(p)).status,403);
  assert.equal((await send(p,undefined,{headers:{'Cf-Access-Jwt-Assertion':''}})).status,403);
  const r=await send(p);assert.equal(r.status,200);assert.match(r.headers.get('cache-control'),/no-store/);
 }
 assert.equal((await send(path+'retention',{})).status,405);
 for(const lang of ['ka','en','ru']){
  const html=await (await send('/admin/privacy?lang='+lang)).text();
  assert.match(html,/privacy-draft/);assert.match(html,/terms-draft/);
  const labels=[...html.matchAll(/data-t="([^"]+)"/g)].map(m=>({dataset:{t:m[1]}}));
  const node={addEventListener(){}};
  const document={...node,documentElement:{lang},getElementById:()=>node,querySelectorAll:()=>labels};
  runInNewContext(await (await send('/admin/records.js')).text(),{document,window:node});
  assert.ok(labels.length>10&&labels.every(n=>n.textContent));
  assert.ok(new Set(labels.map(n=>n.textContent)).size>10);
 }
});
test('Export requires matching email and origin, review preserves the customer',async()=>{
 const {send,sql,alice}=await recordsFixture();
 const email='alice@preview.local',data={email,confirm_email:email};
 assert.equal((await alice(path+'export',data)).status,403);
 assert.equal((await send(path+'export',data,{headers:{Origin:'https://invalid.example'}})).status,403);
 assert.ok((await send(path+'export',{...data,confirm_email:'bob@preview.local'})).status>=400);
 const result=await (await send(path+'export',data)).json();
 assert.equal(result.account.email,email);
 assert.doesNotMatch(JSON.stringify(result),/bob@preview|session_token|access_token/);
 const req=await send(path+'deletion-requests',{email,source:'customer_request',identity_verified:true,confirm:true});
 assert.equal(req.status,201);
 const {request_id}=await req.json();
 const review=()=>send(path+'deletion-requests/review',{request_id,decision:'reviewed_no_action',confirm:true});
 assert.equal((await review()).status,409);
 sql.exec("INSERT INTO auth_users(id,email,role,created_at) VALUES('other','other@preview.local','admin',1)");
 sql.prepare("UPDATE privacy_deletion_requests SET requested_by='other' WHERE id=?").run(request_id);
 assert.equal((await (await review()).json()).data_deleted,false);
 assert.ok((await review()).status>=400);
 assert.ok(sql.prepare('SELECT id FROM auth_users WHERE email=?').get(email));
 assert.equal((await (await send(path+'audit')).json()).entries.length,3);
});
