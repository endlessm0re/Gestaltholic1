import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {recordsFixture} from '../scripts/records-fixture.mjs';
import {scheduleFixture} from '../scripts/schedule-fixture.mjs';
const api='/admin/api/records/';
const list=async(send,q='')=>(await send(api+'list?'+q)).json();
const change=(send,action,a,extra={})=>send(api+action,{appointment_id:a.id,...extra},{headers:{'X-Current-Slot':a.slot_id}});
test('Live availability-only entry cannot serve records',async()=>{
 const {send}=await scheduleFixture();
 for(const p of ['/admin/appointments',api+'list','/admin/records.js','/records.js','/records.css'])assert.ok((await send(p)).status>=400,p);
});
test('Access, D1 role and Google link protect the records page, scripts and data on each host',async()=>{
 const {send,alice,sql}=await recordsFixture();
 for(const base of ['https://gestaltholic.com','https://www.gestaltholic.com']){
  for(const p of ['/admin/appointments',api+'list','/admin/records.js','/admin/records.css']){
   const r=await send(p,undefined,{base});assert.equal(r.status,200);
   assert.match(r.headers.get('cache-control'),/no-store/);
   assert.equal((await alice(p,undefined,{base})).status,403);
   for(const h of [{Cookie:''},{'Cf-Access-Jwt-Assertion':''}])assert.equal((await send(p,undefined,{base,headers:h})).status,403);
  }
 }
 for(const p of ['/records.js','/records.css',api+'resolve','/api/booking/admin/list'])assert.ok((await send(p)).status>=400);
 sql.exec("DELETE FROM auth_google WHERE user_id='operator'");
 assert.equal((await send(api+'list')).status,403);
});
test('Date and status filtering uses Tbilisi calendar boundaries with separate group reservations',async()=>{
 const {send,slots}=await recordsFixture();
 const anchor=new Date((slots[0].starts_at+14400)*1000).toISOString().slice(0,10);
 for(const period of ['day','week','month']){
  const result=await list(send,'period='+period+'&anchor='+anchor+'&kind=group');
  assert.equal(result.rows.length,2);assert.equal(result.stats[0].n,2);
  assert.equal(result.rows[0].participant_count,2);
 }
 assert.equal((await list(send,'period=past')).rows[0].state,'ended');
 for(const q of ['page=-1','anchor=2026-02-31','kind=all&kind=group','state=other','period=x'])assert.equal((await send(api+'list?'+q)).status,400);
});
test('Rescheduling is service-matched, and stale cancellation cannot affect a moved appointment',async()=>{
 const {send,slots,alice}=await recordsFixture();
 const a=(await list(send)).rows[0];
 assert.equal((await change(send,'reschedule',a,{slot_id:slots[2].id})).status,409);
 assert.equal((await change(send,'reschedule',a,{slot_id:slots[1].id})).status,200);
 assert.equal((await change(send,'cancel',a)).status,409);
 const moved=(await list(send)).rows[0];assert.equal(moved.slot_id,slots[1].id);
 assert.equal((await change(send,'cancel',moved)).status,200);
 const own=await (await alice('/api/booking/mine')).json();
 assert.equal(own.appointments.find(x=>x.id===a.id).resolution,'practice_review');
});
test('Group cancellation leaves the other participant booked and forbids cross-origin changes',async()=>{
 const {send}=await recordsFixture(),a=(await list(send,'kind=group')).rows[0];
 assert.equal((await send(api+'cancel',{appointment_id:a.id},{headers:{Origin:'https://wrong.example','X-Current-Slot':a.slot_id}})).status,403);
 assert.equal((await send(api+'cancel',{appointment_id:a.id})).status,400);
 assert.equal((await change(send,'cancel',a)).status,200);
 const left=await list(send,'kind=group&state=booked');
 assert.equal(left.rows.length,1);assert.equal(left.rows[0].participant_count,1);
});
test('No-show is possible once after the end, never for future reservations',async()=>{
 const {send}=await recordsFixture(),a=(await list(send,'period=past')).rows[0];
 assert.equal((await change(send,'no-show',(await list(send)).rows[0])).status,409);
 assert.equal((await change(send,'no-show',a)).status,200);
 assert.equal((await change(send,'no-show',a)).status,409);
 assert.equal((await list(send,'period=past&state=missed')).rows[0].fee_payable_gel,75);
});
test('Translated page and client render rows, hide email by default and clear on page hide',async()=>{
 const {send}=await recordsFixture();
 for(const lang of ['ka','en','ru']){
  const html=await (await send('/admin/appointments?lang='+lang)).text();
  assert.ok((await (await send('/admin/?lang='+lang)).text()).includes('/admin/appointments?lang='+lang));
  assert.doesNotMatch(html,/calendar\.js|@preview/);
  class El{
   children=[];value='all';dataset={};
   append(...items){this.children.push(...items);}
   replaceChildren(){this.children=[];}
   setAttribute(){}
   after(n){this.next=n;n.isConnected=true;}
   remove(){this.isConnected=false;}
   focus(){}
   click(){this.onclick();}
   scrollIntoView(){}
   classList={toggle(){}};
  }
  const ids=Object.fromEntries([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],new El()]));
  ids.labels.textContent=html.split('id="labels">')[1].split('</div>')[0];ids.period.value='future';
  const events={};
  const document={getElementById:k=>ids[k],createElement:()=>new El(),documentElement:{lang},
    querySelectorAll:()=>[],addEventListener(){}};
  runInNewContext(readFileSync('public/records.js','utf8'),{document,window:{addEventListener:(k,f)=>events[k]=f},Intl,URLSearchParams,Option:El,fetch:path=>send(path)});
  for(let i=0;i<100&&ids.refresh.disabled;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(ids.rows.children.length,3);
  if(lang==='ka'){
   const label=ids.rows.children[0].children[0].children[0].textContent;
   assert.match(label,/^\d{1,2} [ა-ჰ]+ \d{4}, 10:00$/);
  }
  assert.equal(ids.rows.children[0].children[0].children.at(-1).hidden,true);
  const panel=ids.rows.children[0].children[1].children.at(-1);
  const trigger=panel.children[2];
  trigger.click();
  assert.equal(trigger.next.className,'decision');
  assert.equal(trigger.next.children.at(-1).textContent,({ka:'დადასტურება',en:'Confirm',ru:'Подтвердить'})[lang]);
  trigger.next.onkeydown({key:'Escape',preventDefault(){}});
  assert.equal(trigger.next.isConnected,false);
  events.pagehide();assert.equal(ids.rows.children.length,0);
 }
});
test('History paginates without losing tied timestamps and never lists customer data in statistics',async()=>{
 const {sql,send}=await recordsFixture();
 for(let i=0;i<26;i++)sql.prepare("INSERT INTO appointments(id,user_id,slot_id,status,created_at,updated_at,policy_version) VALUES(?,'bob','past','cancelled',1,1,'local-preview-v1')").run('history-'+i);
 const first=await list(send,'period=past'),last=await list(send,'period=past&page=1');
 assert.equal(first.rows.length,25);
 assert.equal(last.rows.length,2);
 assert.equal(new Set([...first.rows,...last.rows].map(a=>a.id)).size,27);
 assert.equal(first.stats.find(a=>a.state==='cancelled').n,26);
 assert.doesNotMatch(JSON.stringify(first.stats),/@/);
});
test('Settlement requires Access, role, confirmation, current slot and current state',async()=>{
 const {send,alice,sql}=await recordsFixture();
 const a=(await list(send)).rows[0];
 const data={confirm:true,outcome:'force_client',expected_state:'booked'};
 const resolve=(extra={},row=a)=>change(send,'resolve',row,{...data,...extra});
 assert.equal((await change(alice,'resolve',a,data)).status,403);
 assert.equal((await send(api+'resolve',{...data,appointment_id:a.id},{headers:{'X-Current-Slot':a.slot_id,'Cf-Access-Jwt-Assertion':''}})).status,403);
 assert.equal((await resolve({confirm:false})).status,400);
 assert.equal((await resolve({}, {...a,slot_id:'past'})).status,409);
 assert.equal((await resolve({expected_state:'missed'})).status,409);
 assert.equal((await resolve()).status,200);
 assert.equal((await resolve()).status,409);
 assert.equal((await resolve({outcome:'transfer_done',expected_state:'force_client'})).status,200);
 assert.deepEqual(sql.prepare('SELECT resolution FROM appointment_resolution_events WHERE appointment_id=? ORDER BY id').all(a.id).map(x=>x.resolution),['force_client','transfer_done']);
});
test('Customer cancellation allows one prepayment decision and one credit redemption',async()=>{
 const {send,alice}=await recordsFixture();
 const a=(await list(send)).rows[0];
 const {pageHeaders}=await import('../scripts/appointment-fixture.mjs');
 assert.equal((await alice('/api/booking/cancel',{appointment_id:a.id},{headers:pageHeaders('alice')})).status,200);
 const settle=(outcome,expected_state='prepayment_review')=>change(send,'resolve',a,{outcome,confirm:true,expected_state});
 assert.equal((await settle('credit_issued')).status,200);
 assert.equal((await settle('refunded')).status,409);
 assert.equal((await settle('credit_used','credit_issued')).status,200);
 assert.equal((await settle('credit_used','credit_issued')).status,409);
});
