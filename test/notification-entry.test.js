import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/notification-entry.js';
import {mailFixture} from '../scripts/mail-fixture.mjs';
import {pageHeaders} from '../scripts/appointment-fixture.mjs';
import {validateNotificationRelease} from '../scripts/public-release.mjs';
const request=(f,action,data,headers={})=>f.alice('/api/booking/'+action,data,{headers:{...pageHeaders('alice'),...headers}});
const snapshot=async f=>(await request(f,'snapshot')).json();
const book=(f,slot)=>request(f,'create',{slot_id:slot.id,accept_terms:true,confirm_adult:true,terms_language:'en'});
const pref=(enabled=true)=>({email_notifications:enabled,reminder_notifications:enabled,language:'ka',consent:enabled});
test('Drafts lock the notification Worker, scheduler and release check',async()=>{
 const f=await mailFixture();
 assert.equal((await worker.fetch(new Request('https://gestaltholic.com/booking'),f.env)).status,503);
 const read=p=>JSON.parse(readFileSync(p));
 const c=read('wrangler.jsonc');
 c.main='src/notification-entry.js';
 for(const k of ['BOOKING','NOTIFICATIONS','EMAIL'])c.vars['PRODUCTION_'+k+'_ENABLED']='true';
 const validate=()=>validateNotificationRelease(c,read('public-review.json'),read('google-review.json'));
 assert.throws(validate,/drafts/);
 c.vars.PRODUCTION_EMAIL_AUTH_ENABLED='true';assert.throws(validate,/locked/);
 c.triggers.crons=[];assert.throws(validate,/configuration/);
});
test('Notification UI is conditional in all languages and email login stays closed',async()=>{
 const f=await mailFixture();
 for(const lang of ['ka','en','ru']){
  const html=await (await f.alice('/booking?lang='+lang)).text();
  assert.match(html,/id="notificationPreferences"/);
  assert.doesNotMatch(html,/booking-server|adminNav/);
 }
 assert.ok((await f.alice('/api/auth/email/start',{})).status>=400);
 assert.equal((await snapshot(f)).preferences,null);
 f.env.PRODUCTION_NOTIFICATIONS_ENABLED='false';
 assert.match(await (await f.alice('/booking')).text(),/data-paused="yes"/);
 assert.equal((await request(f,'preferences',pref())).status,503);
});
test('No consent, no customer messages. Preferences require the displayed account and explicit opt-in',async()=>{
 const f=await mailFixture();
 assert.equal((await request(f,'preferences',{...pref(),consent:false})).status,400);
 assert.equal((await request(f,'preferences',pref(),pageHeaders('bob'))).status,401);
 assert.equal((await book(f,(await snapshot(f)).slots[0])).status,201);
 assert.equal(f.sql.prepare('SELECT count(*) AS n FROM notification_outbox').get().n,0);
});
test('Scheduled mock sends once per reminder window and honors a paused queue',async()=>{
 const f=await mailFixture();
 assert.equal((await request(f,'preferences',pref())).status,200);
 const {slots,preferences}=await snapshot(f);
 assert.equal(preferences.language,'ka');
 const s=slots[0];
 assert.equal((await book(f,s)).status,201);
 f.env.PRODUCTION_NOTIFICATIONS_ENABLED='false';
 await f.tick();assert.equal(f.messages.length,0);
 f.env.PRODUCTION_NOTIFICATIONS_ENABLED='true';
 await f.tick();await f.tick();assert.equal(f.messages.length,1);
 await f.tick(s.starts_at-86400);assert.equal(f.messages.length,2);
 await f.tick(s.starts_at-3600);assert.equal(f.messages.length,3);
 for(const m of f.messages){assert.match(m.text,/[ა-ჰ]/);assert.doesNotMatch(m.text,/individual|alice|\d\d:\d\d/);}
});
test('Changing a booking replaces reminders, cancellation clears them, admin routing is separate',async()=>{
 const f=await mailFixture();
 f.sql.exec("INSERT INTO notification_admin_recipients VALUES('schedule@preview.local','en',1,1,1)");
 await request(f,'preferences',pref());
 const {slots}=await snapshot(f);
 const {id}=await (await book(f,slots[0])).json();
 await f.tick();
 assert.equal(f.messages.length,2);
 assert.equal((await request(f,'reschedule',{appointment_id:id,slot_id:slots[1].id})).status,200);
 await f.tick();assert.equal(f.messages.length,4);
 assert.equal((await request(f,'cancel',{appointment_id:id})).status,200);
 await f.tick();await f.tick(slots[1].starts_at-3600);assert.equal(f.messages.length,6);
});
test('Revoking email stops pending reminders and webhooks reject unsigned input',async()=>{
 const f=await mailFixture();
 await request(f,'preferences',pref());
 const slot=(await snapshot(f)).slots[0];
 await book(f,slot);await f.tick();
 f.env.PRODUCTION_NOTIFICATIONS_ENABLED='false';
 assert.equal((await request(f,'preferences',pref(false))).status,200);
 f.env.PRODUCTION_NOTIFICATIONS_ENABLED='true';
 await f.tick(slot.starts_at-3600);
 assert.equal(f.messages.length,1);
 assert.ok((await f.alice('/api/webhooks/resend',{})).status>=400);
});
