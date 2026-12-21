import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import entry,{appointmentRequest} from '../src/appointments-entry.js';
import {appointmentFixture,pageHeaders} from '../scripts/appointment-fixture.mjs';
import {validateAppointmentRelease} from '../scripts/public-release.mjs';
import {legalDocumentSnapshot} from '../src/prelaunch.js';
const snapshot=async send=>(await send('/api/booking/snapshot')).json();
const request=(send,action,data,id='alice',lang='en')=>send('/api/booking/'+action,data,{headers:pageHeaders(id,lang)});
const form=(slot,lang='en')=>({slot_id:slot.id,terms_language:lang,accept_terms:true,confirm_adult:true});
test('Drafts block the deployed entry and its release validator',async()=>{
 const read=path=>JSON.parse(readFileSync(path));
 const config=read('wrangler.jsonc');
 config.main='src/appointments-entry.js';config.vars.PRODUCTION_BOOKING_ENABLED='true';
 const validate=()=>validateAppointmentRelease(config,read('public-review.json'),read('google-review.json'));
 assert.throws(validate,/drafts/);
 config.vars.PRODUCTION_EMAIL_ENABLED='true';assert.throws(validate,/locked/);
 const {env}=await appointmentFixture();
 const r=new Request('https://gestaltholic.com/booking');
 assert.equal((await entry.fetch(r,env)).status,503);
 for(const key of ['ACCESS_ISSUER','ACCESS_AUDIENCE','ACCESS_ADMIN_EMAILS','PRODUCTION_AUTH_ENABLED','PRODUCTION_ADMIN_ENABLED','PRODUCTION_BOOKING_ENABLED','PRODUCTION_EMAIL_ENABLED','PUBLIC_LEGAL_APPROVED','GOOGLE_CLIENT_SECRET'])
   assert.equal((await appointmentRequest(r,{...env,[key]:''})).status,503,key);
});
test('Exact routing keeps admin, email and demo surfaces closed to customers',async()=>{
 const {alice,send,sql}=await appointmentFixture();
 assert.equal((await send('/admin/')).status,200);
 assert.equal((await send('/admin/api/schedule')).status,200);
 for(const p of ['/admin/','/admin/api/schedule','/api/booking/admin/appointments','/api/booking/preferences','/api/auth/email/start','/booking.js','/booking-server.js','/api/booking/create/'])
  assert.ok((await alice(p)).status>=400,p);
 assert.equal((await alice('/booking',undefined,{base:'https://other.example'})).status,503);
 sql.exec("UPDATE app_metadata SET value='12' WHERE key='schema_version'");
 for(const p of ['/booking','/api/booking/snapshot'])assert.equal((await alice(p)).status,503);
});
test('Both hosts render translated booking, matching archive pages and account navigation',async()=>{
 const {alice}=await appointmentFixture();
 for(const base of ['https://gestaltholic.com','https://www.gestaltholic.com'])for(const lang of ['ka','en','ru']){
  const get=async p=>{const r=await alice(p+'?lang='+lang,undefined,{base});assert.equal(r.status,200,p);return r.text();};
  for(const path of ['/','/services/','/account/'])assert.ok((await get(path)).includes('/booking?lang='+lang),path);
  for(const p of ['/booking','/booking/','/booking.html']){
   const html=await get(p);
   assert.ok(html.includes(pageHeaders('alice',lang)['X-Booking-Documents']));
   assert.doesNotMatch(html,/notificationPreferences|booking-server|adminNav|booking-optimistic/);
   for(const src of html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g))await get(src[1]);
  }
  for(const kind of ['terms','privacy']){
   const doc=legalDocumentSnapshot(kind,lang),html=await get('/'+kind);
   assert.ok(html.includes(doc.version));
   for(const [h] of JSON.parse(doc.content).sections)assert.ok(html.includes(h));
  }
 }
});
test('Stale account, changed terms, missing consent and foreign origin cannot create a reservation',async()=>{
 const {alice,sql}=await appointmentFixture();
 const payload=form((await snapshot(alice)).slots[0]);
 for(const headers of [pageHeaders('bob'),pageHeaders('alice','ru'),{...pageHeaders('alice'),Origin:'https://foreign.example'},{Cookie:''}]){
  assert.ok((await alice('/api/booking/create',payload,{headers})).status>=400);
 }
 for(const key of ['accept_terms','confirm_adult'])assert.equal((await request(alice,'create',{...payload,[key]:false})).status,400);
 assert.equal(sql.prepare('SELECT count(*) n FROM appointments').get().n,0);
});
test('Create, privately list, move and cancel with matching Georgian consent and live schedule occupancy',async()=>{
 const {alice,bob,send,sql}=await appointmentFixture();
 const [first,next]= (await snapshot(alice)).slots;
 const created=await request(alice,'create',form(first,'ka'),'alice','ka');
 assert.equal(created.status,201);
 const {id}=await created.json();
 const saved=sql.prepare('SELECT * FROM appointment_document_acceptances WHERE appointment_id=?').get(id);
 assert.equal(saved.language,'ka');
 for(const k of ['terms','privacy'])assert.equal(saved[k+'_content_sha256'],legalDocumentSnapshot(k,'ka').sha256);
 assert.equal((await snapshot(bob)).appointments.length,0);
 assert.equal((await request(bob,'cancel',{appointment_id:id},'bob')).status,409);
 assert.equal((await request(alice,'reschedule',{appointment_id:id,slot_id:next.id})).status,200);
 const schedule=await (await send('/admin/api/schedule')).json();
 assert.equal(schedule.slots.find(s=>s.id===next.id).booked,1);
 assert.equal((await request(alice,'cancel',{appointment_id:id})).status,200);
 assert.equal((await snapshot(alice)).appointments[0].status,'cancelled');
});
test('Two sessions competing for one slot leave one acceptance',async()=>{
 const {alice,bob,sql}=await appointmentFixture();
 const payload=form((await snapshot(alice)).slots[0]);
 const replies=await Promise.all([request(alice,'create',payload),request(bob,'create',payload,'bob')]);
 assert.deepEqual(replies.map(r=>r.status).sort(),[201,409]);
 assert.equal(sql.prepare('SELECT count(*) n FROM appointment_document_acceptances').get().n,1);
});
test('Customer script renders real fixture data and resets consent after a confirmed response',async()=>{
 const {alice}=await appointmentFixture();
 const html=await (await alice('/booking?lang=en')).text();
 class El{
  children=[];dataset={};value='';events={};
  setAttribute(){}scrollIntoView(){}append(...nodes){this.children.push(...nodes);}
  replaceChildren(){this.children=[];}addEventListener(k,f){this.events[k]=f;}
  querySelector(){return new El();}
 }
 const ids=Object.fromEntries(Array.from(html.matchAll(/id="([^"]+)"/g),m=>[m[1],new El()]));
 const document={documentElement:{lang:'en',dataset:{docs:html.match(/data-docs="([^"]+)"/)[1]}},
  querySelector:()=>new El(),querySelectorAll:()=>[],createElement:()=>new El(),getElementById:k=>ids[k]};
 const fetch=(path,o)=>alice(path,o.body&&JSON.parse(o.body),{headers:o.headers});
 await runInNewContext(readFileSync('public/booking-client.js','utf8'),{document,window:new El(),fetch,Intl});
 assert.equal(ids.slots.children.length,4);
 const book=ids.slots.children[0].children[1].children[0];
 assert.equal(book.disabled,false);
 ids.accept.checked=ids.confirmAdult.checked=true;
 book.events.click();
 for(let i=0;i<100&&ids.refresh.disabled;i++)await new Promise(resolve=>setTimeout(resolve,10));
 assert.equal(ids.status.textContent,'Appointment confirmed.');
 assert.equal(ids.accept.checked,false);
 assert.equal(ids.confirmAdult.checked,false);
 assert.equal(ids.appointments.children.length,2);
});
