import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {bookingRoutes} from '../src/booking.js';

const origin='https://gestaltholic.com';
const enc=new TextEncoder();
const hash=async value=>Buffer.from(await crypto.subtle.digest('SHA-256',enc.encode(value))).toString('hex');
function fixture(){
 const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
 for(const name of ['0001_foundation','0002_auth','0003_booking','0004_notifications','0005_performance','0006_admin_availability','0007_production_booking','0008_production_notifications','0009_blocked_appointment_dates','0010_privacy_controls','0011_adult_eligibility','0012_group_and_attendance_rules','0013_practice_rules'])
  sql.exec(readFileSync(new URL(`../migrations/${name}.sql`,import.meta.url),'utf8'));
 const DB={
  prepare(query){return {bind(...args){return {
   first:async()=>sql.prepare(query).get(...args)||null,
   all:async()=>({results:sql.prepare(query).all(...args)}),
   run:()=>/^\s*(SELECT|WITH)\b/i.test(query)?{results:sql.prepare(query).all(...args)}:{results:[],meta:sql.prepare(query).run(...args)}
  };}}},
  async batch(statements){sql.exec('BEGIN');try{const results=statements.map(statement=>statement.run());sql.exec('COMMIT');return results;}catch(error){sql.exec('ROLLBACK');throw error;}}
 };
 const env={ENVIRONMENT:'production',PUBLIC_LEGAL_APPROVED:'true',PRODUCTION_AUTH_ENABLED:'true',
  PRODUCTION_ADMIN_ENABLED:'true',PRODUCTION_BOOKING_ENABLED:'true',GOOGLE_CLIENT_ID:'test-client',
  GOOGLE_CLIENT_SECRET:'test-secret',AUTH_RATE_LIMIT_SECRET:'privacy-admin-test-rate-limit-secret',DB};
 return {sql,env};
}
async function addAccount(sql,id,email,role){
 const token=crypto.randomUUID().replaceAll('-','').padEnd(64,'a').slice(0,64),created=Math.floor(Date.now()/1000);
 sql.prepare('INSERT INTO auth_users(id,email,role,created_at) VALUES(?,?,?,?)').run(id,email,role,created);
 sql.prepare('INSERT INTO auth_sessions(digest,user_id,expires_at) VALUES(?,?,?)').run(await hash(token),id,created+3600);
 return {id,email,role,token};
}
function call(env,account,path,data,options={}){
 const headers=new Headers({'CF-Connecting-IP':options.ip||'203.0.113.80'});
 if(account)headers.set('Cookie',`__Host-gest_session=${account.token}`);
 if(data!==undefined){headers.set('Origin',options.origin||origin);headers.set('Content-Type',options.contentType||'application/json');}
 const request=new Request(origin+path,{method:data===undefined?'GET':options.method||'POST',headers,body:data===undefined?undefined:JSON.stringify(data)});
 const identity=account?.role==='admin'?{email:account.email,subject:`access-${account.id}`}:null;
 return bookingRoutes(request,env,identity);
}
async function customerData(sql,env){
 const customer=await addAccount(sql,'subject-customer','subject@example.com','customer');
 const preferences=await call(env,customer,'/api/booking/preferences',{
  email_notifications:true,reminder_notifications:false,language:'ru',consent:true
 });
 assert.equal(preferences.status,200);
 const startsAt=Math.ceil((Date.now()/1000+7200)/900)*900;
 sql.prepare(`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,modality,format)
  VALUES('privacy-slot',?,?,'ka',1,'individual','online')`).run(startsAt,startsAt+3600);
 const booking=await call(env,customer,'/api/booking/create',{
  slot_id:'privacy-slot',accept_terms:true,terms_language:'ru',confirm_adult:true
 });
 assert.equal(booking.status,201);
 sql.prepare('INSERT INTO auth_google(subject,user_id,created_at) VALUES(?,?,?)')
  .run('test-google-subject',customer.id,Math.floor(Date.now()/1000));
 return customer;
}

test('privacy export requires a matching enabled Access administrator and audits a minimal no-store export',async()=>{
 const {sql,env}=fixture(),customer=await customerData(sql,env),admin=await addAccount(sql,'privacy-admin','admin@gestaltholic.com','admin');
 const path='/api/booking/admin/privacy/export';
 assert.equal((await call(env,customer,path,{email:customer.email,confirm_email:customer.email})).status,403);
 assert.equal((await call(env,admin,path,{email:customer.email,confirm_email:'other@example.com'})).status,400);
 assert.equal((await call(env,admin,path,{email:customer.email,confirm_email:customer.email},{origin:'https://attacker.example'})).status,403);
 const response=await call(env,admin,path,{email:customer.email,confirm_email:customer.email});
 assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');
 assert.match(response.headers.get('content-disposition'),/attachment/);
 const data=await response.json();
 assert.equal(data.account.email,customer.email);
 assert.equal(data.google_identities[0].subject,'test-google-subject');
 assert.equal(data.appointments[0].accepted_terms_version,'booking-terms-draft-v5');
 assert.equal(data.appointments[0].accepted_privacy_version,'privacy-draft-v4');
 assert.equal(data.appointments[0].accepted_terms_language,'ru');
 assert.match(data.appointments[0].accepted_terms_sha256,/^[a-f0-9]{64}$/);
 assert.match(data.appointments[0].accepted_privacy_sha256,/^[a-f0-9]{64}$/);
 assert.deepEqual(data.notification_consent_history.map(event=>event.change_kind),['consent_granted']);
 assert.deepEqual(data.notification_delivery.map(item=>item.kind),['booked']);
 const serialized=JSON.stringify(data);
 for(const secret of [customer.token,'auth_sessions','auth_email_challenges','idempotency_key','AUTH_RATE_LIMIT_SECRET'])assert.equal(serialized.includes(secret),false,secret);
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM privacy_admin_audit_log WHERE action='data_export'").get().count,1);
});

test('deletion requests are staged, duplicate-safe and require a second administrator review without deleting data',async()=>{
 const {sql,env}=fixture(),customer=await customerData(sql,env);
 const first=await addAccount(sql,'request-admin','first-admin@gestaltholic.com','admin');
 const second=await addAccount(sql,'review-admin','second-admin@gestaltholic.com','admin');
 const path='/api/booking/admin/privacy/deletion-requests';
 assert.equal((await call(env,first,path,{email:customer.email,source:'customer_request',confirm:true,identity_verified:false})).status,403);
 const staged=await call(env,first,path,{email:customer.email,source:'customer_request',confirm:true,identity_verified:true});
 assert.equal(staged.status,201);assert.deepEqual(await staged.json(),{
  request_id:(await sql.prepare('SELECT id FROM privacy_deletion_requests').get()).id,
  status:'pending_review',data_deleted:false
 });
 assert.equal((await call(env,first,path,{email:customer.email,source:'customer_request',confirm:true,identity_verified:true})).status,409);
 const requestId=sql.prepare('SELECT id FROM privacy_deletion_requests').get().id;
 const reviewPath='/api/booking/admin/privacy/deletion-requests/review';
 assert.equal((await call(env,first,reviewPath,{request_id:requestId,decision:'reviewed_no_action',confirm:true})).status,409);
 const reviewed=await call(env,second,reviewPath,{request_id:requestId,decision:'reviewed_no_action',confirm:true});
 assert.equal(reviewed.status,200);assert.deepEqual(await reviewed.json(),{
  request_id:requestId,status:'reviewed_no_action',data_deleted:false
 });
 assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM appointments WHERE user_id=?').get(customer.id).count,1);
 assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM auth_users WHERE id=?').get(customer.id).count,1);
 assert.equal(sql.prepare('SELECT status FROM privacy_deletion_requests WHERE id=?').get(requestId).status,'reviewed_no_action');
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM privacy_admin_audit_log WHERE action IN ('deletion_request_staged','deletion_request_reviewed')").get().count,2);
 assert.equal((await call(env,second,'/api/booking/admin/privacy/deletion-requests',{email:customer.email,source:'customer_request',confirm:true,identity_verified:true},{method:'DELETE'})).status,404);
});

test('other retention categories begin unset, require an approval reference and never trigger data deletion',async()=>{
 const {sql,env}=fixture(),customer=await customerData(sql,env),admin=await addAccount(sql,'retention-admin','retention-admin@gestaltholic.com','admin');
 const path='/api/booking/admin/privacy/retention';
 let result=await (await call(env,admin,path)).json();
 assert.equal(result.rules.length,10);
 assert.ok(result.rules.every(rule=>rule.retention_days===null&&rule.approval_reference===null));
 assert.equal((await call(env,admin,path,{category:'notification_outbox',retention_days:17,approval_reference:'test-only-approval',confirm:true})).status,200);
 assert.equal((await call(env,admin,path,{category:'notification_outbox',retention_days:0,approval_reference:'test-only-approval',confirm:true})).status,400);
 assert.equal((await call(env,admin,path,{category:'notification_outbox',retention_days:17,approval_reference:customer.email,confirm:true})).status,400);
 assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM appointments WHERE user_id=?').get(customer.id).count,1);
 assert.equal(sql.prepare('SELECT retention_days,approval_reference FROM privacy_retention_rules WHERE category=?').get('notification_outbox').retention_days,17);
 const cleared=await call(env,admin,path,{category:'notification_outbox',retention_days:null,approval_reference:null,confirm:true});
 assert.equal((await cleared.json()).automatic_deletion,false);
 result=await (await call(env,admin,path)).json();
 assert.ok(result.rules.every(rule=>rule.retention_days===null));
 assert.equal(sql.prepare("SELECT COUNT(*) AS count FROM privacy_admin_audit_log WHERE action='retention_rule_updated'").get().count,2);
});

test('12-month review uses Tbilisi anniversaries, requires an administrator and preserves records',async()=>{
 const {sql,env}=fixture(),customer=await customerData(sql,env),admin=await addAccount(sql,'review-admin','review@gestaltholic.com','admin');
 const path='/api/booking/admin/privacy/retention',queue=path+'-review';
 assert.equal((await call(env,customer,queue)).status,403);
 const result=await (await call(env,admin,path)).json();
 for(const category of ['accounts','appointments']){
  assert.equal(result.rules.find(r=>r.category===category).review_months,12);
  assert.equal((await call(env,admin,path,{category,retention_days:17,approval_reference:'test-only-approval',confirm:true})).status,400);
 }
 assert.equal((await call(env,admin,queue+'?offset=-2')).status,400);
 const anchor=Date.parse('2020-02-28T21:00:00Z')/1000;
 sql.prepare('UPDATE auth_users SET created_at=?,last_activity_at=? WHERE id=?').run(anchor,anchor,customer.id);
 const r=await call(env,admin,queue);
 assert.equal(r.status,200);
 assert.match(r.headers.get('cache-control'),/no-store/);
 const data=await r.json();
 assert.equal(data.records.length,1);
 assert.equal(data.records[0].review_at,Date.parse('2021-02-27T21:00:00Z')/1000);
 assert.equal(data.automatic_deletion,false);
 assert.equal(sql.prepare("SELECT anchor FROM practice_retention_review WHERE category='appointments'").get().anchor,sql.prepare('SELECT ends_at FROM appointment_slots').get().ends_at);
 assert.equal((await call(env,customer,'/api/booking/mine')).status,200);
 assert.equal((await (await call(env,admin,queue)).json()).records.length,0);
});
