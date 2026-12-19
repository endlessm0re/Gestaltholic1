import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {bookingRoutes} from '../src/booking.js';
import {handleResendWebhook,processProductionNotifications} from '../src/notifications.js';
import {createResendAdapter} from '../src/resend.js';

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
  PRODUCTION_BOOKING_ENABLED:'true',PRODUCTION_EMAIL_ENABLED:'false',PRODUCTION_NOTIFICATIONS_ENABLED:'false',
  GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-secret',
  AUTH_RATE_LIMIT_SECRET:'phase-three-production-rate-limit-test-secret',DB};
 return {sql,env};
}
async function customer(sql,email='customer@gestaltholic.com'){
 const id=crypto.randomUUID(),token=crypto.randomUUID().replaceAll('-','').padEnd(64,'a').slice(0,64),t=Math.floor(Date.now()/1000);
 sql.prepare('INSERT INTO auth_users(id,email,created_at) VALUES(?,?,?)').run(id,email,t);
 sql.prepare('INSERT INTO auth_sessions(digest,user_id,expires_at) VALUES(?,?,?)').run(await hash(token),id,t+3600);
 return {id,token,email};
}
async function request(env,user,path,data){
 const headers=new Headers({Cookie:`__Host-gest_session=${user.token}`,'CF-Connecting-IP':'198.51.100.45'});
 if(data!==undefined){headers.set('Origin',origin);headers.set('Content-Type','application/json');}
 const payload=path==='/api/booking/create'&&data&&!Object.hasOwn(data,'confirm_adult')?{...data,confirm_adult:true}:data;
 return bookingRoutes(new Request(origin+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(payload)}),env);
}
function newSlot(sql,id,startsAt){
 sql.prepare(`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,modality,format)
  VALUES(?,?,?,'ka',1,'individual','online')`).run(id,startsAt,startsAt+3600);
}
async function consent(env,user,options={}){
 return request(env,user,'/api/booking/preferences',{
  email_notifications:options.email??true,reminder_notifications:options.reminders??true,
  language:options.language??'ka',consent:options.consent??true
 });
}
const future=()=>Math.ceil((Date.now()/1000+40*3600)/900)*900;
function emailEnabled(env){
 return {...env,PRODUCTION_ADMIN_ENABLED:'true',PRODUCTION_EMAIL_ENABLED:'true',PRODUCTION_NOTIFICATIONS_ENABLED:'true',
  RESEND_API_KEY:'re_mock_phase_three_api_key_0123456789',RESEND_FROM:'notifications@gestaltholic.com',
  RESEND_WEBHOOK_SECRET:'whsec_'+Buffer.from('phase-three-webhook-secret-for-tests-0123456789').toString('base64')};
}

test('production outbox scheduler remains inert unless every production gate is explicitly open',async()=>{
 const {env}=fixture();let calls=0;const mock=async()=>{calls++;return Response.json({id:'must-not-send'});};
 const closed={...emailEnabled(env),PRODUCTION_EMAIL_ENABLED:'false',PRODUCTION_NOTIFICATIONS_ENABLED:'false'};
 assert.deepEqual(await processProductionNotifications(closed,Math.floor(Date.now()/1000),mock),{processed:0});
 const partial={...emailEnabled(env),PRODUCTION_ADMIN_ENABLED:'false'};
 assert.deepEqual(await processProductionNotifications(partial,Math.floor(Date.now()/1000),mock),{processed:0});
 partial.PRODUCTION_ADMIN_ENABLED='true';partial.PRODUCTION_NOTIFICATIONS_ENABLED='false';
 assert.deepEqual(await processProductionNotifications(partial,Math.floor(Date.now()/1000),mock),{processed:0});
 assert.equal(calls,0);
});

test('production notifications fail closed until schema version 13 is present',async()=>{
 const {sql,env}=fixture();
 sql.prepare("UPDATE app_metadata SET value='9' WHERE key='schema_version'").run();
 await assert.rejects(processProductionNotifications(emailEnabled(env),Math.floor(Date.now()/1000),async()=>{
  throw new Error('provider must not be called');
 }),/schema is not ready/);
});

test('production notification preferences are opt-in, language-aware and suppress withdrawn consent',async()=>{
 const {sql,env}=fixture(),user=await customer(sql),start=future();newSlot(sql,'slot-consent',start);
 const defaults=await request(env,user,'/api/booking/preferences');
 assert.deepEqual((await defaults.json()).preferences,{email_enabled:0,reminders_enabled:0,language:'en'});
 assert.equal((await request(env,user,'/api/booking/preferences',{
  email_notifications:true,reminder_notifications:true,language:'ka',consent:false
 })).status,400);
 assert.equal(sql.prepare('SELECT count(*) n FROM appointment_notification_preferences').get().n,0);
 assert.equal(sql.prepare('SELECT count(*) n FROM appointment_notification_consent_events').get().n,0);
 assert.equal((await consent(env,user,{language:'ru'})).status,200);
 assert.deepEqual(sql.prepare('SELECT change_kind,email_enabled,language FROM appointment_notification_consent_events ORDER BY changed_at,id').all().map(row=>({...row})),[
  {change_kind:'consent_granted',email_enabled:1,language:'ru'}
 ]);
 const originalConsentAt=sql.prepare('SELECT consented_at FROM appointment_notification_preferences WHERE user_id=?').get(user.id).consented_at;
 const booking=await request(env,user,'/api/booking/create',{slot_id:'slot-consent',accept_terms:true,terms_language:'en'});
 assert.equal(booking.status,201);
 const {id}=await booking.json();
 assert.deepEqual(sql.prepare('SELECT kind,audience,status FROM notification_outbox ORDER BY kind,audience').all().map(row=>({...row})),[
  {kind:'booked',audience:'customer',status:'pending'},
  {kind:'reminder1',audience:'customer',status:'pending'},
  {kind:'reminder24',audience:'customer',status:'pending'}
 ]);
 assert.equal(sql.prepare("SELECT language FROM notification_outbox WHERE audience='customer' AND kind='booked'").get().language,'ru');
 assert.equal(sql.prepare("SELECT recipient_email FROM notification_outbox WHERE audience='customer'").get().recipient_email,null);
 assert.equal((await consent(env,user,{language:'ka'})).status,200);
 assert.equal(sql.prepare('SELECT consented_at FROM appointment_notification_preferences WHERE user_id=?').get(user.id).consented_at,originalConsentAt);
 assert.equal((await consent(env,user,{email:true,reminders:false,language:'ka'})).status,200);
 assert.equal((await consent(env,user,{email:false,reminders:false,consent:false})).status,200);
 assert.deepEqual(sql.prepare('SELECT change_kind,email_enabled FROM appointment_notification_consent_events ORDER BY changed_at,id').all().map(row=>({...row})),[
  {change_kind:'consent_granted',email_enabled:1},
  {change_kind:'preferences_changed',email_enabled:1},
  {change_kind:'reminders_disabled',email_enabled:1},
  {change_kind:'consent_withdrawn',email_enabled:0}
 ]);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE status='pending'").get().n,0);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE status='suppressed' AND last_error_code='preference_withdrawn'").get().n,3);
 assert.equal((await request(env,user,'/api/booking/cancel',{appointment_id:id})).status,200);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE kind='cancelled' AND audience='customer'").get().n,0);
});

test('production booking mutations atomically enqueue generic customer and admin event notifications',async()=>{
 const {sql,env}=fixture(),user=await customer(sql),start=future();
 sql.prepare(`INSERT INTO notification_admin_recipients(email,language,enabled,created_at,updated_at)
  VALUES('operator@gestaltholic.com','en',1,?,?)`).run(start-40000,start-40000);
 await consent(env,user,{email:true,reminders:false});
 newSlot(sql,'slot-a',start);newSlot(sql,'slot-b',start+7200);
 const created=await request(env,user,'/api/booking/create',{slot_id:'slot-a',accept_terms:true,terms_language:'en'});
 const {id}=await created.json();
 assert.equal(created.status,201);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE kind='booked' AND status='pending'").get().n,2);
 assert.equal((await request(env,user,'/api/booking/reschedule',{appointment_id:id,slot_id:'slot-b'})).status,200);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE kind='booked' AND status='suppressed'").get().n,2);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE kind='rescheduled' AND status='pending'").get().n,2);
 assert.equal((await request(env,user,'/api/booking/cancel',{appointment_id:id})).status,200);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE kind='cancelled' AND status='pending'").get().n,2);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE status='pending' AND kind LIKE 'reminder%'").get().n,0);
});

test('production Resend adapter is gated, mocked in tests, and sends only bounded generic text',async()=>{
 const {env}=fixture(),configured={...emailEnabled(env),PRODUCTION_EMAIL_ENABLED:'false'};let calls=0;
 const message={from:configured.RESEND_FROM,to:['customer@gestaltholic.com'],subject:'Generic update',text:'Your appointment has been updated.'};
 await assert.rejects(createResendAdapter(configured).send(message),/email_not_configured/);
 configured.PRODUCTION_EMAIL_ENABLED='true';
 const adapter=createResendAdapter(configured,async(url,init)=>{
  calls++;assert.equal(url,'https://api.resend.com/emails');assert.equal(init.redirect,'manual');
  assert.equal(init.headers.authorization,'Bearer '+configured.RESEND_API_KEY);
  assert.equal(init.headers['Idempotency-Key'],'outbox:stable-key');
  assert.deepEqual(JSON.parse(init.body),message);
  return Response.json({id:'mock-resend-id'});
 });
 assert.deepEqual(await adapter.send(message,{idempotencyKey:'outbox:stable-key'}),{id:'mock-resend-id',status:'sent'});
 assert.equal(calls,1);
 await assert.rejects(adapter.send({...message,to:['person@example.test']},{idempotencyKey:'bad'}),/email_not_configured/);
});

test('outbox uses atomic claims, stable idempotency and provider retry backoff',async()=>{
 const {sql,env}=fixture(),user=await customer(sql),start=future(),now=Math.floor(Date.now()/1000);
 newSlot(sql,'slot-outbox',start);await consent(env,user,{reminders:false});
 await request(env,user,'/api/booking/create',{slot_id:'slot-outbox',accept_terms:true,terms_language:'en'});
 const configured=emailEnabled(env);let calls=0,failFirst=true;
 const fetcher=async(url,init)=>{
  calls++;assert.ok(init.headers['Idempotency-Key'].startsWith('appointment:'));
  const body=JSON.parse(init.body);assert.deepEqual(body.to,[user.email]);
  assert.doesNotMatch(body.subject+'\n'+body.text,/therapy|medical|individual|online|slot-outbox|customer@/i);
  if(failFirst){failFirst=false;return new Response('mock temporary error',{status:503});}
  return Response.json({id:'mock-idempotent-provider-id'});
 };
 const runs=await Promise.all([
  processProductionNotifications(configured,now,fetcher),
  processProductionNotifications(configured,now,fetcher)
 ]);
 assert.equal(runs.reduce((sum,result)=>sum+result.processed,0),1);
 assert.equal(calls,1);
 let row=sql.prepare("SELECT status,attempts,next_attempt_at,idempotency_key FROM notification_outbox WHERE kind='booked' AND audience='customer'").get();
 assert.equal(row.status,'retry');assert.equal(row.attempts,1);const stableKey=row.idempotency_key;
 assert.equal((await processProductionNotifications(configured,now+59,fetcher)).processed,0);
 assert.equal((await processProductionNotifications(configured,now+60,fetcher)).processed,1);
 row=sql.prepare("SELECT status,attempts,idempotency_key,provider_id,last_error_code,next_attempt_at FROM notification_outbox WHERE kind='booked' AND audience='customer'").get();
 assert.equal(row.status,'sent',JSON.stringify({...row,calls}));assert.equal(row.attempts,2);assert.equal(row.idempotency_key,stableKey);
 assert.equal(row.provider_id,'mock-idempotent-provider-id');assert.equal(calls,2);
});

test('provider-level suppression responses block future notifications to that address',async()=>{
 const {sql,env}=fixture(),user=await customer(sql),start=future(),now=Math.floor(Date.now()/1000);
 newSlot(sql,'slot-suppressed',start);await consent(env,user,{reminders:true});
 await request(env,user,'/api/booking/create',{slot_id:'slot-suppressed',accept_terms:true,terms_language:'en'});
 const configured=emailEnabled(env),fetcher=async()=>Response.json({name:'recipient_suppressed'},{status:422});
 assert.equal((await processProductionNotifications(configured,now,fetcher)).processed,1);
 assert.equal(sql.prepare('SELECT reason FROM notification_suppressions WHERE email=?').get(user.email).reason,'provider_suppression');
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE status='suppressed'").get().n,3);
});

function signedWebhook(secret,id,t,payload){
 const raw=JSON.stringify(payload),timestamp=String(t);
 const key=Buffer.from(secret.slice(6),'base64');
 return crypto.subtle.importKey('raw',key,{name:'HMAC',hash:'SHA-256'},false,['sign']).then(async cryptoKey=>{
  const signature=Buffer.from(await crypto.subtle.sign('HMAC',cryptoKey,enc.encode(`${id}.${timestamp}.${raw}`))).toString('base64');
  return new Request(origin+'/api/webhooks/resend',{method:'POST',headers:{
   'Content-Type':'application/json','svix-id':id,'svix-timestamp':timestamp,'svix-signature':`v1,${signature}`
  },body:raw});
 });
}

test('webhook verifies Svix signatures, deduplicates events and suppresses bounced recipients',async()=>{
 const {sql,env}=fixture(),user=await customer(sql),start=future(),now=Math.floor(Date.now()/1000);
 newSlot(sql,'slot-webhook',start);await consent(env,user,{reminders:true});
 await request(env,user,'/api/booking/create',{slot_id:'slot-webhook',accept_terms:true,terms_language:'en'});
 const configured=emailEnabled(env),apiFetch=async()=>Response.json({id:'mock-provider-id'});
 assert.equal((await processProductionNotifications(configured,now,apiFetch)).processed,1);
 const secret='whsec_'+Buffer.from('test-only-webhook-secret-for-phase-three').toString('base64');
 configured.RESEND_WEBHOOK_SECRET=secret;
 const payload={type:'email.bounced',created_at:new Date(now*1000).toISOString(),data:{email_id:'mock-provider-id',to:[user.email]}};
 const valid=await signedWebhook(secret,'webhook-event-1',now,payload);
 const result=await handleResendWebhook(valid,configured,now);
 assert.equal(result.status,200);
 assert.equal(sql.prepare("SELECT status FROM notification_outbox WHERE kind='booked' AND audience='customer'").get().status,'suppressed');
 assert.equal(sql.prepare('SELECT reason FROM notification_suppressions WHERE email=?').get(user.email).reason,'bounce');
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_outbox WHERE kind LIKE 'reminder%' AND status='suppressed'").get().n,2);
 const replay=await handleResendWebhook(await signedWebhook(secret,'webhook-event-1',now,payload),configured,now);
 assert.equal(replay.status,200);
 assert.equal(sql.prepare('SELECT count(*) n FROM notification_webhook_events').get().n,1);
 const invalid=await signedWebhook(secret,'webhook-event-2',now,{...payload,type:'email.complained'});
 invalid.headers.set('svix-signature','v1,invalid');
 assert.equal((await handleResendWebhook(invalid,configured,now)).status,400);
 assert.equal((await handleResendWebhook(await signedWebhook(secret,'webhook-event-stale',now-301,payload),configured,now)).status,400);
 assert.equal(sql.prepare('SELECT count(*) n FROM notification_webhook_events').get().n,1);
 assert.equal(sql.prepare("SELECT count(*) n FROM notification_webhook_events WHERE event_type LIKE '%@%'").get().n,0);
});
