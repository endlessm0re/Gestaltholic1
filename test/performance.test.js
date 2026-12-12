import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {runInNewContext} from 'node:vm';
import {createPublicKeyCache} from '../src/public-key-cache.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const clone=x=>JSON.parse(JSON.stringify(x));
const optimistic=runInNewContext(read('public/booking-optimistic.js')+'\noptimisticBooking');
const start=2000000000;
const slot=(id,starts_at=start)=>({id,starts_at,ends_at:starts_at+3600,modality:'individual',format:'online',session_language:'ka'});
const state={user:{email:'a@example.test'},slots:[slot('one'),slot('two',start+3600)],appointments:[],notifications:[]};
test('optimistic booking, cancellation and reschedule do not mutate the rollback state',()=>{
 const before=clone(state),book=optimistic(state,'/api/booking/create',{slot_id:'one'},start-100);assert.deepEqual(state,before);assert.equal(book.slots.length,1);assert.equal(book.appointments[0].optimistic,true);assert.equal(book.appointments[0].slot_id,'one');
 const booked=clone(book);booked.appointments[0].id='real';delete booked.appointments[0].optimistic;
 const moved=optimistic(booked,'/api/booking/reschedule',{appointment_id:'real',slot_id:'two'},start-100);assert.equal(moved.appointments[0].slot_id,'two');assert.equal(moved.slots[0].id,'one');assert.equal(booked.appointments[0].slot_id,'one');
 const cancelled=optimistic(booked,'/api/booking/cancel',{appointment_id:'real'},start-100);assert.equal(cancelled.appointments[0].status,'cancelled');assert.equal(cancelled.slots.length,2);assert.equal(booked.appointments[0].status,'booked');assert.equal(cancelled.notifications,booked.notifications);
});
test('optimistic administrator actions preserve other rows and defer notification truth',()=>{
 const s={...state,slots:state.slots.map(x=>({...x,is_open:1,booked:0})),appointments:[]};
 const closed=optimistic(s,'/api/booking/admin/slot-status',{slot_id:'one',is_open:false},start-1);assert.equal(closed.slots[0].is_open,0);assert.equal(s.slots[0].is_open,1);
 const range=optimistic(s,'/api/booking/admin/create-range',{starts_at:start+7200,count:2,modality:'individual',format:'online',session_language:'ka'},start-1);assert.equal(range.slots.length,4);assert.equal(range.slots[2].optimistic,true);assert.equal(range.slots[3].starts_at,start+10800);assert.equal(range.notifications,s.notifications);
 assert.equal(optimistic(s,'/api/booking/admin/process-notifications',{},start-1),s);
});
test('public signing keys reuse fresh entries, refresh on rotation, and fail closed after expiry',async()=>{
 let clock=0,calls=0,kids=['one'];const cache=createPublicKeyCache({capSeconds:60,clock:()=>clock});const url='https://example.test/keys';const fetcher=async()=>{calls++;return Response.json({keys:kids.map(kid=>({kid}))},{headers:{'cache-control':'public, max-age=120'}});};
 await cache(url,'one',fetcher);await cache(url,'one',fetcher);assert.equal(calls,1);kids=['two'];await cache(url,'two',fetcher);assert.equal(calls,2);clock=60001;await assert.rejects(cache(url,'two',async()=>{throw Error('offline');}));await cache(url,'two',fetcher);assert.equal(calls,3);
});
test('public key cache respects no-store and Age and rejects duplicate keys',async()=>{
 let calls=0,clock=0;const cache=createPublicKeyCache({capSeconds:60,clock:()=>clock});const url='https://example.test/keys';const get=async()=>{calls++;return Response.json({keys:[{kid:'one'}]},{headers:{'cache-control':'no-store, max-age=60'}});};await cache(url,'one',get);await cache(url,'one',get);assert.equal(calls,2);
 const aged=async()=>{calls++;return Response.json({keys:[{kid:'one'}]},{headers:{'cache-control':'max-age=30','age':'25'}});};await cache(url,'one',aged);clock=4999;await cache(url,'one',aged);assert.equal(calls,3);clock=5000;await cache(url,'one',aged);assert.equal(calls,4);
 await assert.rejects(cache(url,'new',async()=>Response.json({keys:[{kid:'new'},{kid:'new'}]})));
});
test('migration preserves previous records and SQLite uses new and existing predicate indexes',()=>{
 const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON');for(const name of ['0001_foundation','0002_auth','0003_booking','0004_notifications'])db.exec(read('migrations/'+name+'.sql'));
 db.exec("INSERT INTO auth_users(id,email,created_at) VALUES('u','a@example.test',1); INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open) VALUES('s',2000000000,2000003600,'ka',1); INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version) VALUES('a','u','s',1,1,'local-preview-v1');");
 db.exec(read('migrations/0005_performance.sql'));assert.equal(db.prepare('SELECT count(*) n FROM appointments').get().n,1);assert.equal(db.prepare('SELECT count(*) n FROM appointment_notifications').get().n,4);assert.equal(db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'5');
 const plan=q=>db.prepare('EXPLAIN QUERY PLAN '+q).all().map(x=>x.detail).join(' ');
 for(const [q,i] of [['SELECT * FROM auth_email_challenges WHERE expires_at<=10','auth_email_challenges_expiry'],['SELECT * FROM auth_google_states WHERE expires_at<=10','auth_google_states_expiry'],['SELECT * FROM auth_google_pending WHERE expires_at<=10','auth_google_pending_expiry'],['SELECT * FROM auth_limits WHERE expires_at<=10','auth_limits_expiry'],['SELECT * FROM appointment_slots WHERE is_open=1 AND starts_at>10 ORDER BY starts_at','appointment_open_start'],["SELECT * FROM appointments WHERE slot_id='s'",'appointment_slot_history'],["SELECT * FROM auth_users WHERE email='a@example.test'",'sqlite_autoindex_auth_users_2'],["SELECT * FROM appointment_notifications WHERE status='pending' AND due_at<10",'notification_due']])assert.ok(plan(q).includes(i),plan(q));
 db.close();
});
test('image loading attributes preserve the hero and defer news-card image decoding',()=>{
 assert.match(read('public/index.html'),/class="circle-art" loading="eager" fetchpriority="high" decoding="async"/);
 assert.match(read('public/booking.js'),/img.loading='lazy'; img.decoding='async'; img.alt=''; img.src=src/);
});
