import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.js';
import {bookingRoutes} from '../src/booking.js';
import {legalDocumentContent} from '../src/prelaunch.js';

const origin='https://gestaltholic.com';
const enc=new TextEncoder();
const hash=async value=>Buffer.from(await crypto.subtle.digest('SHA-256',enc.encode(value))).toString('hex');
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const name of ['0001_foundation','0002_auth','0003_booking','0004_notifications','0005_performance','0006_admin_availability','0007_production_booking','0008_production_notifications','0009_blocked_appointment_dates','0010_privacy_controls','0011_adult_eligibility','0012_group_and_attendance_rules','0013_practice_rules'])sql.exec(readFileSync(new URL(`../migrations/${name}.sql`,import.meta.url),'utf8'));
 const DB={
  prepare(query){return {bind(...args){return {
   first:async()=>sql.prepare(query).get(...args)||null,
   all:async()=>({results:sql.prepare(query).all(...args)}),
   run:()=>/^\s*(SELECT|WITH)\b/i.test(query)?{results:sql.prepare(query).all(...args)}:{results:[],meta:sql.prepare(query).run(...args)}
  };}}},
  async batch(statements){sql.exec('BEGIN');try{const results=statements.map(statement=>statement.run());sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}
 };
 const env={ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',PRODUCTION_AUTH_ENABLED:'true',PRODUCTION_ADMIN_ENABLED:'false',PRODUCTION_BOOKING_ENABLED:'true',GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-secret',AUTH_RATE_LIMIT_SECRET:'phase-two-production-booking-test-secret',DB,ASSETS:{fetch:async request=>{if(new URL(request.url).pathname==='/booking.html')return new Response('<link rel="stylesheet" href="/booking-server.css"><script defer src="/booking-optimistic.js"></script><script defer src="/booking-server.js"></script><p data-t="notificationLanguage"></p><section class="panel"><h2 data-t="mine"></h2>');return new Response('asset '+new URL(request.url).pathname);}}};
 return {sql,env};
}
async function addUser(sql,email,role='customer',id=email){
 sql.prepare('INSERT INTO auth_users(id,email,role,created_at) VALUES(?,?,?,?)').run(id,email,role,Math.floor(Date.now()/1000));
 const token=Buffer.from(`test:${id}`).toString('hex').padEnd(64,'a').slice(0,64),digest=await hash(token);
 sql.prepare('INSERT INTO auth_sessions(digest,user_id,expires_at) VALUES(?,?,?)').run(digest,id,Math.floor(Date.now()/1000)+3600);
 return {id,token,email,role};
}
function client(env,user=null,ip='198.51.100.10'){
 return async(path,data,options={})=>{
  const headers=new Headers({'CF-Connecting-IP':options.ip||ip});
  if(user)headers.set('Cookie',`__Host-gest_session=${user.token}`);
  if(data!==undefined){headers.set('Origin',options.origin||origin);headers.set('Content-Type',options.contentType||'application/json');}
  const payload=path==='/api/booking/create'&&data&&!Object.hasOwn(data,'confirm_adult')&&!options.omitAdultConfirmation?{...data,confirm_adult:true}:data;
  const response=await worker.fetch(new Request(origin+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(payload)}),env);
  return response;
 };
}
const future=()=>Math.ceil((Date.now()/1000+86400+3600)/900)*900;
function slot(sql,id,startsAt,extra={}){sql.prepare('INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,modality,format) VALUES(?,?,?,?,1,?,?)').run(id,startsAt,startsAt+3600,extra.session_language||'ka',extra.modality||'individual',extra.format||'online');}
function adminRequest(user,path,data,identity){
 return bookingRoutes(new Request(origin+path,{method:'POST',headers:{Cookie:`__Host-gest_session=${user.token}`,Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'203.0.113.90'},body:JSON.stringify(data)}),user.env,identity);
}

test('production booking stays closed without its launch gate or complete auth configuration',async()=>{
 const {env}=fixture();env.PRODUCTION_BOOKING_ENABLED='false';
 for(const path of ['/booking.html','/booking-client.js','/api/booking/slots','/api/booking/snapshot','/api/booking/create']){
  assert.equal((await worker.fetch(new Request(origin+path),env)).status,503,path);
 }
 env.PRODUCTION_BOOKING_ENABLED='true';delete env.AUTH_RATE_LIMIT_SECRET;
 assert.equal((await worker.fetch(new Request(origin+'/api/booking/slots'),env)).status,503);
});

test('administrator booking surfaces remain gated even when Phase 1 admin auth is configured',async()=>{
 const {env}=fixture();env.PRODUCTION_ADMIN_ENABLED='true';env.PRODUCTION_BOOKING_ENABLED='false';
 for(const path of ['/admin/','/admin-dashboard.js','/booking-server.js','/api/booking/admin/snapshot']){
  assert.equal((await worker.fetch(new Request(origin+path),env)).status,503,path);
 }
});

test('production booking APIs fail closed until schema version 13 is present',async()=>{
 const {env,sql}=fixture();sql.prepare("UPDATE app_metadata SET value='9' WHERE key='schema_version'").run();
 assert.equal((await client(env)('/api/booking/slots')).status,503);
});

test('production page exposes only its customer bundle and Tbilisi UI after the gate opens',async()=>{
 const {env}=fixture();
 const page=await worker.fetch(new Request(origin+'/booking.html'),env),html=await page.text();
 assert.equal(page.status,200);assert.match(html,/booking-client\.js/);assert.match(html,/booking-client\.css/);
 assert.doesNotMatch(html,/booking-server\.js|booking-optimistic\.js/);
 assert.match(html,/id="productionTerms"/);
 assert.match(html,/id="notificationPreferences"/);
 assert.equal((await worker.fetch(new Request(origin+'/booking-client.js'),env)).status,200);
 assert.equal((await worker.fetch(new Request(origin+'/booking-client.css'),env)).status,200);
 assert.equal((await worker.fetch(new Request(origin+'/booking-server.js'),env)).status,503);
});

test('production customer bookings confirm automatically and keep records private',async()=>{
 const {env,sql}=fixture(),now=future();slot(sql,'slot-one',now);slot(sql,'slot-two',now+3600);slot(sql,'wrong-service',now+7200,{format:'offline'});
 const a=await addUser(sql,'customer-a@gestaltholic.com','customer','customer-a');
 const b=await addUser(sql,'customer-b@gestaltholic.com','customer','customer-b');
 const admin=await addUser(sql,'admin@gestaltholic.com','admin','admin');
 const anonymous=client(env),customerA=client(env,a),customerB=client(env,b),adminClient=client(env,admin);
 const publicSnapshot=await (await anonymous('/api/booking/snapshot')).json();
 assert.equal(publicSnapshot.environment,'production');assert.equal(publicSnapshot.user,null);assert.deepEqual(publicSnapshot.appointments,[]);
 assert.equal((await anonymous('/api/booking/slots')).status,200);
 assert.equal((await adminClient('/api/booking/mine')).status,403);
 assert.equal((await anonymous('/api/booking/mine')).status,401);
 assert.equal((await customerA('/api/booking/create',{slot_id:'slot-one',accept_terms:false})).status,400);
 assert.equal((await customerA('/api/booking/create',{slot_id:'slot-one',accept_terms:true,terms_language:'en'},{omitAdultConfirmation:true})).status,400);
 assert.equal((await customerA('/api/booking/create',{slot_id:'slot-one',accept_terms:true,terms_language:'en',confirm_adult:false})).status,400);
 assert.equal((await customerA('/api/booking/create',{slot_id:'slot-one',accept_terms:true,terms_language:'en',notes:'sensitive'})).status,400);
 assert.equal((await customerA('/api/booking/create',{slot_id:'slot-one',accept_terms:true,terms_language:'en',terms_version:'customer-chosen'})).status,400);
 assert.equal((await customerA('/api/booking/create',{slot_id:'slot-one',accept_terms:true,terms_language:'en'},{origin:'https://attacker.example'})).status,403);
 assert.equal((await customerA('/api/booking/create',{slot_id:'slot-one',accept_terms:true,terms_language:'en'},{contentType:'text/plain'})).status,403);
 const created=await customerA('/api/booking/create',{slot_id:'slot-one',accept_terms:true,terms_language:'en'});
 assert.equal(created.status,201);const booking=await created.json();
 assert.equal(booking.status,'booked');assert.equal(booking.confirmed,true);
 const stored=sql.prepare('SELECT status,customer_terms_version,adult_eligibility_confirmed_at FROM appointments WHERE id=?').get(booking.id);
 assert.equal(stored.status,'booked');assert.equal(stored.customer_terms_version,'production-v1');assert.ok(stored.adult_eligibility_confirmed_at>0);
 const terms=sql.prepare('SELECT terms_version,privacy_version,language,terms_content_sha256,privacy_content_sha256,accepted_at FROM appointment_document_acceptances WHERE appointment_id=?').get(booking.id);
 assert.equal(terms.terms_version,'booking-terms-draft-v5');assert.equal(terms.privacy_version,'privacy-draft-v4');assert.equal(terms.language,'en');
 assert.equal(terms.terms_content_sha256,await hash(legalDocumentContent('terms','en')));
 assert.equal(terms.privacy_content_sha256,await hash(legalDocumentContent('privacy','en')));assert.ok(terms.accepted_at>0);
 for(const [document,version,sha256] of [
  ['terms',terms.terms_version,terms.terms_content_sha256],
  ['privacy',terms.privacy_version,terms.privacy_content_sha256]
 ]){
  const params=new URLSearchParams({document,version,language:terms.language,sha256});
  const archived=await worker.fetch(new Request(`${origin}/api/legal-document?${params}`),env);
  assert.equal(archived.status,200);
  assert.equal((await archived.json()).content,legalDocumentContent(document,terms.language,version));
 }
 assert.throws(()=>sql.prepare('UPDATE appointment_document_acceptances SET language=? WHERE appointment_id=?').run('ru',booking.id),/document_acceptance_immutable/);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM appointment_notifications').get().n,0);
 const mine=await (await customerA('/api/booking/mine')).json();
 assert.equal(mine.appointments.length,1);assert.equal(mine.appointments[0].id,booking.id);assert.equal('email'in mine.appointments[0],false);
 assert.deepEqual((await (await customerB('/api/booking/mine')).json()).appointments,[]);
 assert.equal((await customerB('/api/booking/cancel',{appointment_id:booking.id})).status,409);
 assert.equal((await customerB('/api/booking/reschedule',{appointment_id:booking.id,slot_id:'slot-two'})).status,409);
 assert.equal((await customerA('/api/booking/reschedule',{appointment_id:booking.id,slot_id:'wrong-service'})).status,409);
 assert.equal((await customerA('/api/booking/reschedule',{appointment_id:booking.id,slot_id:'slot-two'})).status,200);
 assert.equal((await (await customerA('/api/booking/mine')).json()).appointments[0].slot_id,'slot-two');
 sql.exec('DELETE FROM auth_limits');
 assert.equal((await customerA('/api/booking/cancel',{appointment_id:booking.id})).status,200);
 assert.equal((await customerA('/api/booking/cancel',{appointment_id:booking.id})).status,409);
 const reopened=await customerB('/api/booking/create',{slot_id:'slot-one',accept_terms:true,terms_language:'ka'});
 assert.equal(reopened.status,201);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM appointments WHERE status='booked'").get().n,1);
 assert.equal(sql.prepare('SELECT language FROM appointment_document_acceptances WHERE appointment_id=(SELECT id FROM appointments WHERE user_id=?)').get('customer-b').language,'ka');
});

test('concurrent production booking requests cannot double book or create duplicate consent records',async()=>{
 const {env,sql}=fixture(),start=future();slot(sql,'contended-slot',start);
 const a=client(env,await addUser(sql,'race-a@gestaltholic.com','customer','race-a'));
 const b=client(env,await addUser(sql,'race-b@gestaltholic.com','customer','race-b'));
 const results=await Promise.all([
  a('/api/booking/create',{slot_id:'contended-slot',accept_terms:true,terms_language:'ru'}),
  b('/api/booking/create',{slot_id:'contended-slot',accept_terms:true,terms_language:'ru'})
 ]);
 assert.deepEqual(results.map(result=>result.status).sort(),[201,409]);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM appointments').get().n,1);
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM appointments WHERE customer_terms_version='production-v1'").get().n,1);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM appointment_document_acceptances').get().n,1);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM appointment_notifications').get().n,0);
 assert.throws(()=>sql.prepare("INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,modality,format) VALUES('overlap',? ,?,'ru',1,'individual','online')").run(start+900,start+4500),/slot_overlap/);
});

test('production administrator role preserves availability and date blocking; notification routes stay inert',async()=>{
 const {env,sql}=fixture();env.PRODUCTION_ADMIN_ENABLED='true';
 const user=await addUser(sql,'calendar-admin@gestaltholic.com','admin','calendar-admin');user.env=env;
 const identity={email:user.email,subject:'verified-cloudflare-access-subject'};
 // Keep both slots on the blocked day even when tests run near Tbilisi midnight.
 const start=Math.ceil(future()/86400)*86400+6*3600;
 const date=new Date((start+14400)*1000).toISOString().slice(0,10);
 slot(sql,'before-block',start);
 assert.equal((await adminRequest(user,'/api/booking/admin/date-block',{date,blocked:true},null)).status,403);
 assert.equal((await adminRequest(user,'/api/booking/admin/date-block',{date,blocked:true},identity)).status,200);
 assert.equal((await (await client(env)(`/api/booking/slots`)).json()).slots.some(item=>item.id==='before-block'),false);
 const created=await adminRequest(user,'/api/booking/admin/create-slot',{starts_at:start+3600,session_language:'ka',modality:'individual',format:'online'},identity);
 assert.equal(created.status,409);
 assert.equal((await adminRequest(user,'/api/booking/admin/date-block',{date,blocked:false},identity)).status,200);
 assert.equal((await adminRequest(user,'/api/booking/admin/process-notifications',{},identity)).status,503);
 assert.equal((await adminRequest(user,'/api/booking/admin/notifications',{},identity)).status,503);
});

test('production booking migration preserves existing records and leaves legacy terms unset',()=>{
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const name of ['0001_foundation','0002_auth','0003_booking','0004_notifications','0005_performance','0006_admin_availability'])sql.exec(readFileSync(new URL(`../migrations/${name}.sql`,import.meta.url),'utf8'));
 sql.exec("INSERT INTO auth_users(id,email,created_at) VALUES('existing-user','existing@invalid.example',1); INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open) VALUES('existing-slot',2000000000,2000003600,'ka',1); INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version) VALUES('existing-booking','existing-user','existing-slot',1,1,'local-preview-v1');");
 sql.exec(readFileSync(new URL('../migrations/0007_production_booking.sql',import.meta.url),'utf8'));
 const row=sql.prepare("SELECT status,customer_terms_version FROM appointments WHERE id='existing-booking'").get();
 assert.equal(row.status,'booked');assert.equal(row.customer_terms_version,null);
 assert.equal(sql.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'7');sql.close();
});

test('booking write limits are account- and IP-scoped and missing Cloudflare IP fails closed',async()=>{
 const {env,sql}=fixture();
 const users=[];
 for(let index=0;index<3;index++)users.push(await addUser(sql,`limit-${index}@gestaltholic.com`,'customer',`limit-user-${index}`));
 for(let index=0;index<20;index++){
  const response=await client(env,users[index%users.length],'203.0.113.44')('/api/booking/create',{});
  assert.equal(response.status,400,`request ${index+1}`);
 }
 assert.equal((await client(env,users[0],'203.0.113.44')('/api/booking/create',{})).status,429);
 const isolated=fixture(),limited=await addUser(isolated.sql,'account-limit@gestaltholic.com','customer','account-limit');
 for(let index=0;index<10;index++)assert.equal((await client(isolated.env,limited,`198.51.100.${index+1}`)('/api/booking/create',{})).status,400);
 assert.equal((await client(isolated.env,limited,'198.51.100.99')('/api/booking/create',{})).status,429);
 const result=await worker.fetch(new Request(origin+'/api/booking/slots'),{...isolated.env,DB:isolated.env.DB});
 assert.equal(result.status,503);
});

test('production refund recording requires matching Access identity and does not duplicate settlements',async()=>{
 const {env,sql}=fixture();env.PRODUCTION_ADMIN_ENABLED='true';
 const user=await addUser(sql,'calendar-admin@gestaltholic.com','admin','calendar-admin');user.env=env;
 const customer=client(env,await addUser(sql,'customer-a@gestaltholic.com','customer','customer-a'));
 slot(sql,'practice-slot',future());
 const created=await customer('/api/booking/create',{slot_id:'practice-slot',accept_terms:true,terms_language:'en'});
 assert.equal(created.status,201);
 const {id}=sql.prepare("SELECT id FROM appointments WHERE slot_id='practice-slot'").get();
 assert.equal((await customer('/api/booking/cancel',{appointment_id:id})).status,200);
 const record=identity=>adminRequest(user,'/api/booking/admin/resolve',{appointment_id:id,outcome:'refunded',confirm:true},identity);
 assert.equal((await record(null)).status,403);
 assert.equal((await record({email:'other@gestaltholic.com',subject:'other'})).status,403);
 const identity={email:user.email,subject:'access-admin'};
 assert.deepEqual((await Promise.all([record(identity),record(identity)])).map(r=>r.status).sort(),[200,409]);
 const row=(await (await customer('/api/booking/snapshot')).json()).appointments[0];
 assert.equal(row.resolution,'refunded');
 assert.equal('resolution_by' in row,false);
});
