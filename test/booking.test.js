import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import worker from '../src/worker.js';
const origin='http://127.0.0.1:8787';
function fixture(){const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const name of ['0001_foundation','0002_auth','0003_booking','0004_notifications','0005_performance','0006_admin_availability','0007_production_booking','0008_production_notifications'])sql.exec(readFileSync(new URL(`../migrations/${name}.sql`,import.meta.url),'utf8'));const DB={prepare(q){return {bind(...args){return {first:async()=>sql.prepare(q).get(...args)||null,all:async()=>({results:sql.prepare(q).all(...args)}),run:async()=>/^SELECT\b/i.test(q)?{results:sql.prepare(q).all(...args)}:sql.prepare(q).run(...args)}}}},async batch(items){sql.exec('BEGIN');try{const out=[];for(const i of items)out.push(await i.run());sql.exec('COMMIT');return out;}catch(e){sql.exec('ROLLBACK');throw e;}}};return {sql,env:{DB,ENVIRONMENT:'local',ASSETS:{fetch:async()=>new Response('asset')}}};}
function browser(env){const cookies=new Map();return async(path,data,opts={})=>{const headers=new Headers({Cookie:[...cookies].map(([k,v])=>`${k}=${v}`).join('; ')});if(data!==undefined){headers.set('Content-Type','application/json');headers.set('Origin',opts.origin||origin);}const r=await worker.fetch(new Request(origin+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data)}),env);for(const c of r.headers.getSetCookie()){const [k,v]=c.split(';')[0].split('=');if(v)cookies.set(k,v);else cookies.delete(k);}return r;};}
async function login(b,email){const r=await b('/api/auth/email/start',{email});assert.equal(r.status,200);const {localPreviewCode:code}=await r.json();assert.equal((await b('/api/auth/email/verify',{email,code})).status,200);}
const future=()=>Math.ceil(Date.now()/900000)*900+86400;
const payload=(starts_at,more={})=>({starts_at,session_language:'ka',modality:'individual',format:'online',...more});
async function add(admin,start,more={}){const r=await admin('/api/booking/admin/create-slot',payload(start,more));assert.equal(r.status,201);return (await r.json()).id;}
async function setup(){const {env,sql}=fixture();const admin=browser(env),a=browser(env),b=browser(env);await login(admin,'admin@example.test');sql.prepare("UPDATE auth_users SET role='admin' WHERE email='admin@example.test'").run();await login(a,'a@example.test');await login(b,'b@example.test');return {env,sql,admin,a,b,start:future()};}
test('booking APIs enforce sessions, fictional accounts, roles and same-origin writes',async()=>{const {env,sql,admin,a,start}=await setup();const anonymous=browser(env);assert.equal((await anonymous('/api/booking/slots')).status,200);assert.equal((await anonymous('/api/booking/mine')).status,401);assert.equal((await a('/api/booking/admin/create-slot',payload(start))).status,403);assert.equal((await a('/admin/')).status,403);assert.equal((await admin('/api/booking/admin/create-slot',payload(start),{origin:'https://other.test'})).status,403);const real=browser(env);await login(real,'notfictional@invalid.example');assert.equal((await real('/api/booking/mine')).status,403);sql.prepare("UPDATE auth_users SET disabled=1 WHERE email='a@example.test'").run();assert.equal((await a('/api/booking/mine')).status,401);});
test('admin slots are explicit, validated and cannot overlap across languages or types',async()=>{const {admin,a,start}=await setup();const id=await add(admin,start);assert.equal((await admin('/api/booking/admin/create-slot',payload(start+900,{session_language:'ru'}))).status,409);assert.equal((await admin('/api/booking/admin/create-slot',payload(start+3600,{modality:'group'}))).status,400);assert.equal((await admin('/api/booking/admin/create-slot',payload(start-172800))).status,400);assert.equal((await admin('/api/booking/admin/create-slot',payload(start+1))).status,400);assert.equal((await admin('/api/booking/admin/slot-status',{slot_id:id,is_open:false})).status,200);assert.deepEqual((await (await a('/api/booking/slots')).json()).slots,[]);assert.equal((await admin('/api/booking/admin/slot-status',{slot_id:id,is_open:true})).status,200);assert.equal((await (await a('/api/booking/slots')).json()).slots.length,1);});
test('booking is atomic, private, and rejects extra personal fields',async()=>{const {admin,a,b,start,sql}=await setup();const slot_id=await add(admin,start);assert.equal((await a('/api/booking/create',{slot_id,accept_test_terms:false})).status,400);assert.equal((await a('/api/booking/create',{slot_id,accept_test_terms:true,notes:'test'})).status,400);const both=await Promise.all([a('/api/booking/create',{slot_id,accept_test_terms:true}),b('/api/booking/create',{slot_id,accept_test_terms:true})]);assert.deepEqual(both.map(r=>r.status).sort(),[201,409]);const winner=both[0].status===201?a:b,loser=winner===a?b:a;const {id}=await (both.find(r=>r.status===201)).json();assert.equal((await (await winner('/api/booking/mine')).json()).appointments.length,1);assert.deepEqual((await (await loser('/api/booking/mine')).json()).appointments,[]);assert.equal((await loser('/api/booking/cancel',{appointment_id:id})).status,409);assert.equal((await admin('/api/booking/admin/slot-status',{slot_id,is_open:false})).status,409);assert.deepEqual((await (await loser('/api/booking/slots')).json()).slots,[]);assert.equal(sql.prepare('SELECT COUNT(*) n FROM appointments').get().n,1);assert.equal((await (await admin('/api/booking/admin/appointments')).json()).appointments.length,1);});
test('rescheduling is atomic, respects ownership and preserves service type; cancellation frees slot',async()=>{const {admin,a,b,start}=await setup();const old=await add(admin,start),target=await add(admin,start+3600),other=await add(admin,start+7200,{format:'offline'});const {id}=await (await a('/api/booking/create',{slot_id:old,accept_test_terms:true})).json();assert.equal((await b('/api/booking/reschedule',{appointment_id:id,slot_id:target})).status,409);assert.equal((await a('/api/booking/reschedule',{appointment_id:id,slot_id:other})).status,409);assert.equal((await a('/api/booking/reschedule',{appointment_id:id,slot_id:target})).status,200);assert.equal((await (await a('/api/booking/mine')).json()).appointments[0].slot_id,target);assert.equal((await b('/api/booking/create',{slot_id:old,accept_test_terms:true})).status,201);assert.equal((await a('/api/booking/reschedule',{appointment_id:id,slot_id:old})).status,409);assert.equal((await (await a('/api/booking/mine')).json()).appointments[0].slot_id,target);assert.equal((await a('/api/booking/cancel',{appointment_id:id})).status,200);assert.equal((await a('/api/booking/cancel',{appointment_id:id})).status,409);assert.equal((await b('/api/booking/create',{slot_id:target,accept_test_terms:true})).status,201);});
test('admin cancellation and database overlap backstop',async()=>{const {sql,admin,a,start}=await setup();const slot_id=await add(admin,start);assert.throws(()=>sql.prepare('INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open) VALUES(?,?,?,?,?)').run('duplicate',start+900,start+4500,'ru',1),/slot_overlap/);const {id}=await (await a('/api/booking/create',{slot_id,accept_test_terms:true})).json();assert.equal((await admin('/api/booking/admin/cancel',{appointment_id:id})).status,200);assert.equal((await (await a('/api/booking/mine')).json()).appointments[0].status,'cancelled');});

test('notification previews are atomic, restricted to fictional recipients and use booking language',async()=>{
 const {admin,a,b,start,sql}=await setup(),slot_id=await add(admin,start+86400);
 assert.equal((await a('/api/booking/create',{slot_id,accept_test_terms:true,notification_language:'fr'})).status,400);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM appointment_notifications').get().n,0);
 assert.equal((await a('/api/booking/create',{slot_id,accept_test_terms:true,notification_language:'ka'})).status,201);
 assert.equal((await b('/api/booking/create',{slot_id,accept_test_terms:true,notification_language:'ru'})).status,409);
 const rows=(await (await admin('/api/booking/admin/notifications')).json()).notifications;
 assert.equal(rows.length,4);
 assert.deepEqual(rows.filter(n=>n.status==='simulated').map(n=>n.audience).sort(),['admin','customer']);
 assert.deepEqual(rows.filter(n=>n.status==='pending').map(n=>n.kind).sort(),['reminder1','reminder24']);
 const customer=rows.find(n=>n.kind==='booked'&&n.audience==='customer');
 assert.equal(customer.recipient,'a@example.test');assert.equal(customer.language,'ka');assert.match(customer.body,/დადასტურებულია/);
 const staff=rows.find(n=>n.audience==='admin');assert.equal(staff.recipient,'admin@example.test');assert.match(staff.body,/new appointment/);
 assert.doesNotMatch(staff.body,/a@example\.test|individual|online|therapy/i);
});

test('booking confirmations use Georgian, English and Russian without appointment details',async()=>{
 const {admin,a,start}=await setup();
 for(const [index,language] of ['ka','en','ru'].entries()){
  const slot_id=await add(admin,start+86400+index*3600);
  assert.equal((await a('/api/booking/create',{slot_id,accept_test_terms:true,notification_language:language})).status,201);
  const rows=(await (await admin('/api/booking/admin/notifications')).json()).notifications;
  const customer=rows.find(n=>n.kind==='booked'&&n.audience==='customer'&&n.language===language);
  assert.ok(customer);assert.ok(customer.subject);assert.ok(customer.body);
  assert.doesNotMatch(customer.body,/example\.test|individual|couples|online|offline|therapy|medical|diagnos/i);
 }
});

test('notification log and simulation require fictional administrator and same-origin POST',async()=>{
 const {env,sql,admin,a}=await setup(),anon=browser(env),real=browser(env);
 assert.equal((await anon('/api/booking/admin/notifications')).status,401);
 assert.equal((await a('/api/booking/admin/notifications')).status,403);
 assert.equal((await a('/api/booking/admin/process-notifications',{})).status,403);
 assert.equal((await admin('/api/booking/admin/process-notifications',{}, {origin:'https://outside.test'})).status,403);
 assert.equal((await admin('/api/booking/admin/process-notifications',{as_of:0})).status,400);
 assert.equal((await admin('/api/booking/admin/process-notifications',{recipient:'real@invalid.example'})).status,400);
 await login(real,'real@invalid.example');sql.prepare("UPDATE auth_users SET role='admin' WHERE email='real@invalid.example'").run();
 assert.equal((await real('/api/booking/admin/notifications')).status,403);
 assert.equal((await real('/api/booking/admin/process-notifications',{})).status,403);
});

test('24-hour and 1-hour reminders are due once, not before their scheduled time',async()=>{
 const {admin,a,start,sql}=await setup(),s=start+86400,slot_id=await add(admin,s);
 await a('/api/booking/create',{slot_id,accept_test_terms:true,notification_language:'ru'});
 const state=()=>sql.prepare("SELECT kind,status,processed_at FROM appointment_notifications WHERE kind LIKE 'reminder%' ORDER BY due_at").all().map(x=>({...x}));
 assert.equal((await admin('/api/booking/admin/process-notifications',{as_of:s-86401})).status,200);
 assert.deepEqual(state().map(n=>n.status),['pending','pending']);
 assert.equal((await admin('/api/booking/admin/process-notifications',{as_of:s-86400})).status,200);
 assert.deepEqual(state().map(n=>n.status),['simulated','pending']);
 const first=state()[0];
 await admin('/api/booking/admin/process-notifications',{as_of:s-3600});
 assert.deepEqual(state().map(n=>n.status),['simulated','simulated']);assert.deepEqual(state()[0],first);
 const before=state();await admin('/api/booking/admin/process-notifications',{as_of:s-1800});assert.deepEqual(state(),before);
 const messages=(await (await admin('/api/booking/admin/notifications')).json()).notifications;
 assert.match(messages.find(n=>n.kind==='reminder24').body,/Напоминаем/);
});

test('rescheduling replaces pending reminders and cancellation suppresses them without duplicates',async()=>{
 const {admin,a,start,sql}=await setup(),old=await add(admin,start+86400),target=await add(admin,start+172800);
 const {id}=await (await a('/api/booking/create',{slot_id:old,accept_test_terms:true,notification_language:'en'})).json();
 assert.equal((await a('/api/booking/reschedule',{appointment_id:id,slot_id:target})).status,200);
 const rows=()=>sql.prepare('SELECT kind,slot_id,status,language FROM appointment_notifications ORDER BY id').all();
 assert.equal(rows().filter(n=>n.kind==='rescheduled'&&n.status==='simulated').length,2);
 assert.equal(rows().filter(n=>n.slot_id===old&&n.status==='skipped').length,2);
 assert.equal(rows().filter(n=>n.slot_id===target&&n.status==='pending').length,2);
 assert.equal((await admin('/api/booking/admin/cancel',{appointment_id:id})).status,200);
 assert.equal((await admin('/api/booking/admin/cancel',{appointment_id:id})).status,409);
 assert.equal(rows().filter(n=>n.kind==='cancelled').length,2);assert.equal(rows().filter(n=>n.status==='pending').length,0);
 await admin('/api/booking/admin/process-notifications',{as_of:start+172800-1800});
 assert.equal(rows().filter(n=>n.kind.startsWith('reminder')&&n.status==='simulated').length,0);
});

test('scheduled preview skips missed, expired and disabled-account reminders; production scheduling stays inert',async()=>{
 const {env,sql,admin,a,b,start}=await setup(),s=start+86400,first=await add(admin,s),second=await add(admin,s+3600),third=await add(admin,s+7200);
 await a('/api/booking/create',{slot_id:first,accept_test_terms:true});
 await a('/api/booking/create',{slot_id:second,accept_test_terms:true});
 await b('/api/booking/create',{slot_id:third,accept_test_terms:true});
 sql.prepare("UPDATE auth_users SET disabled=1 WHERE email='b@example.test'").run();
 const schedule={scheduledTime:(s+1800)*1000};
 await worker.scheduled(schedule,{...env,ENVIRONMENT:'production',DB:undefined});
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM appointment_notifications WHERE status='pending'").get().n,6);
 await worker.scheduled(schedule,env);
 const rows=sql.prepare("SELECT kind,slot_id,status FROM appointment_notifications WHERE kind LIKE 'reminder%'").all();
 assert.equal(rows.filter(n=>n.slot_id===first&&n.status==='skipped').length,2);
 assert.equal(rows.find(n=>n.slot_id===second&&n.kind==='reminder24').status,'skipped');
 assert.equal(rows.find(n=>n.slot_id===second&&n.kind==='reminder1').status,'simulated');
 assert.equal(rows.find(n=>n.slot_id===third&&n.kind==='reminder24').status,'skipped');
 assert.equal(rows.find(n=>n.slot_id===third&&n.kind==='reminder1').status,'pending');
});

test('short-notice bookings do not queue reminders whose due time has passed',async()=>{
 const {sql,admin,a}=await setup(),t=Math.floor(Date.now()/1000),s=Math.ceil((t+7200)/900)*900,slot_id=await add(admin,s);
 assert.equal((await a('/api/booking/create',{slot_id,accept_test_terms:true})).status,201);
 assert.deepEqual(sql.prepare("SELECT kind FROM appointment_notifications WHERE status='pending'").all().map(n=>n.kind),['reminder1']);
});

test('migration preserves existing appointments without inventing historical notifications',()=>{
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const name of ['0001_foundation','0002_auth','0003_booking'])sql.exec(readFileSync(new URL(`../migrations/${name}.sql`,import.meta.url),'utf8'));
 sql.exec("INSERT INTO auth_users(id,email,created_at) VALUES('u','a@example.test',1); INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open) VALUES('s',2000000000,2000003600,'ka',1); INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version) VALUES('a','u','s',1,1,'local-preview-v1');");
 sql.exec(readFileSync(new URL('../migrations/0004_notifications.sql',import.meta.url),'utf8'));
 assert.equal(sql.prepare("SELECT status FROM appointments WHERE id='a'").get().status,'booked');
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM appointment_notifications').get().n,0);
 assert.equal(sql.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'4');sql.close();
});

test('admin bulk availability is bounded, authorized, and atomic on overlap',async()=>{
 const {env,sql,admin,a,start}=await setup(), range={...payload(start),count:3};
 assert.equal((await browser(env)('/api/booking/admin/create-range',range)).status,401);
 assert.equal((await a('/api/booking/admin/create-range',range)).status,403);
 assert.equal((await admin('/api/booking/admin/create-range',range,{origin:'https://other.test'})).status,403);
 for(const count of [0,13,1.5,'3'])assert.equal((await admin('/api/booking/admin/create-range',{...range,count})).status,400);
 assert.equal((await admin('/api/booking/admin/create-range',{...range,starts_at:start+90*86400})).status,400);
 await add(admin,start+3600);
 assert.equal((await admin('/api/booking/admin/create-range',range)).status,409);
 assert.equal(sql.prepare('SELECT count(*) AS n FROM appointment_slots').get().n,1);
 const result=await admin('/api/booking/admin/create-range',{...range,starts_at:start+86400});assert.equal(result.status,201);assert.equal((await result.json()).count,3);
 const rows=sql.prepare('SELECT starts_at,ends_at FROM appointment_slots WHERE starts_at>=? ORDER BY starts_at').all(start+86400);
 assert.deepEqual(rows.map(x=>x.starts_at),[start+86400,start+90000,start+93600]);assert.ok(rows.every(x=>x.ends_at-x.starts_at===3600));
});

test('admin reschedule preserves service and owner, generates notifications and rejects unauthorized moves',async()=>{
 const {env,sql,admin,a,b,start}=await setup();const first=await add(admin,start),next=await add(admin,start+7200),wrong=await add(admin,start+14400,{format:'offline'});
 const created=await a('/api/booking/create',{slot_id:first,accept_test_terms:true,notification_language:'ru'});assert.equal(created.status,201);const {id}=await created.json();
 const move={appointment_id:id,slot_id:next};
 assert.equal((await b('/api/booking/reschedule',move)).status,409);assert.equal((await a('/api/booking/admin/reschedule',move)).status,403);assert.equal((await browser(env)('/api/booking/admin/reschedule',move)).status,401);
 assert.equal((await admin('/api/booking/admin/reschedule',move,{origin:'https://other.test'})).status,403);assert.equal((await admin('/api/booking/admin/reschedule',{...move,slot_id:wrong})).status,409);
 assert.equal((await admin('/api/booking/admin/reschedule',move)).status,200);assert.equal((await admin('/api/booking/admin/reschedule',move)).status,409);
 const mine=(await (await a('/api/booking/mine')).json()).appointments;assert.equal(mine[0].slot_id,next);assert.equal((await (await b('/api/booking/mine')).json()).appointments.length,0);
 const rows=sql.prepare('SELECT kind,status,language,slot_id FROM appointment_notifications WHERE appointment_id=?').all(id);assert.ok(rows.some(n=>n.kind==='rescheduled'&&n.language==='ru'&&n.status==='simulated'));assert.ok(rows.filter(n=>n.slot_id===first&&n.kind.startsWith('reminder')).every(n=>n.status==='skipped'));
 assert.ok(rows.some(n=>n.slot_id===next&&n.kind==='reminder1'&&n.status==='pending'));
});

test('screen snapshots preserve ownership, roles, private cache controls and row-independent D1 round trips',async()=>{
 const {env,sql,admin,a,b,start}=await setup();const first=await add(admin,start);await add(admin,start+3600);await a('/api/booking/create',{slot_id:first,accept_test_terms:true});
 const raw=env.DB;let prepares=0,batches=0;env.DB={prepare(...args){prepares++;return raw.prepare(...args);},batch(items){batches++;return raw.batch(items);}};
 const customer=await a('/api/booking/snapshot');assert.equal(customer.headers.get('cache-control'),'no-store');const own=await customer.json();assert.equal(own.appointments.length,1);assert.equal(own.slots.length,1);assert.equal(own.user.email,'a@example.test');assert.deepEqual(own.notifications,[]);assert.equal(prepares,3);assert.equal(batches,1);
 const other=await (await b('/api/booking/snapshot')).json();assert.deepEqual(other.appointments,[]);assert.deepEqual(other.notifications,[]);assert.equal((await a('/api/booking/admin/snapshot')).status,403);
 const anon=await (await browser(env)('/api/booking/snapshot')).json();assert.equal(anon.user,null);assert.deepEqual(anon.appointments,[]);
 prepares=0;batches=0;const ar=await admin('/api/booking/admin/snapshot');assert.equal(ar.headers.get('cache-control'),'no-store');const all=await ar.json();assert.equal(all.appointments.length,1);assert.equal(all.notifications.length,4);assert.deepEqual(all.blockedDates,[]);assert.equal(prepares,5);assert.equal(batches,1);
 sql.prepare("UPDATE auth_users SET disabled=1 WHERE email='admin@example.test'").run();assert.equal((await admin('/api/booking/admin/snapshot')).status,401);
});

test('admin can block a date without deleting availability and reopen it later',async()=>{
 const {env,sql,admin,a,start}=await setup(),anon=browser(env);
 const dayStart=Math.floor((start+14400)/86400)*86400-14400;
 const date=new Date((dayStart+14400)*1000).toISOString().slice(0,10);
 const first=await add(admin,dayStart+9*3600),second=await add(admin,dayStart+10*3600);
 const {id}=await (await a('/api/booking/create',{slot_id:first,accept_test_terms:true})).json();
 assert.equal((await anon('/api/booking/admin/date-block',{date,blocked:true})).status,401);
 assert.equal((await a('/api/booking/admin/date-block',{date,blocked:true})).status,403);
 assert.equal((await admin('/api/booking/admin/date-block',{date,blocked:true},{origin:'https://outside.test'})).status,403);
 assert.equal((await admin('/api/booking/admin/date-block',{date:'2026-02-30',blocked:true})).status,400);
 assert.equal((await admin('/api/booking/admin/date-block',{date,blocked:true})).status,200);
 assert.deepEqual((await (await a('/api/booking/slots')).json()).slots,[]);
 const snapshot=await (await admin('/api/booking/admin/snapshot')).json();
 assert.ok(snapshot.blockedDates.includes(date));
 assert.ok(snapshot.slots.filter(s=>s.id===first||s.id===second).every(s=>s.is_blocked));
 assert.equal(snapshot.appointments.find(x=>x.id===id).status,'booked');
 assert.equal((await admin('/api/booking/admin/create-slot',payload(dayStart+11*3600))).status,409);
 assert.equal((await admin('/api/booking/admin/create-range',{...payload(dayStart+11*3600),count:2})).status,409);
 assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM appointment_slots WHERE date(starts_at,'unixepoch','+4 hours')=?").get(date).n,2);
 assert.equal((await admin('/api/booking/admin/slot-status',{slot_id:second,is_open:true})).status,409);
 assert.throws(()=>sql.prepare('INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open) VALUES(?,?,?,?,?)').run('blocked-direct',dayStart+12*3600,dayStart+13*3600,'ka',1),/blocked_date/);
 assert.equal((await admin('/api/booking/admin/date-block',{date,blocked:false})).status,200);
 const available=(await (await a('/api/booking/slots')).json()).slots;
 assert.deepEqual(available.map(s=>s.id),[second]);
 assert.deepEqual((await (await admin('/api/booking/admin/snapshot')).json()).blockedDates,[]);
});

test('admin appointment history retains upcoming and past records separately within bounds',async()=>{
 const {sql,admin,start}=await setup();
 const owner=sql.prepare("SELECT id FROM auth_users WHERE email='a@example.test'").get().id;
 const past= Math.floor(Date.now()/1000)-86400;
 sql.prepare("INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open) VALUES(?,?,?,?,0)").run('history-past',past,past+3600,'ka');
 sql.prepare("INSERT INTO appointments(id,user_id,slot_id,status,created_at,updated_at,policy_version) VALUES(?,?,?,'cancelled',?,?,?)").run('appointment-past',owner,'history-past',past,past,'local-preview-v1');
 const addFuture=sql.prepare("INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open) VALUES(?,?,?,?,0)");
 const addCancelled=sql.prepare("INSERT INTO appointments(id,user_id,slot_id,status,created_at,updated_at,policy_version) VALUES(?,?,?,'cancelled',?,?,?)");
 for(let i=0;i<501;i++){
  const starts=start+i*3600,slotId='history-future-'+i;
  addFuture.run(slotId,starts,starts+3600,'ka');
  addCancelled.run('appointment-future-'+i,owner,slotId,starts,starts,'local-preview-v1');
 }
 const response=await admin('/api/booking/admin/snapshot'),data=await response.json();
 assert.equal(response.status,200);
 assert.equal(data.appointments.filter(x=>x.starts_at>=start).length,500);
 assert.ok(data.appointments.some(x=>x.id==='appointment-past'));
});
