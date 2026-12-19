import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

const migration=name=>readFileSync(new URL(`../migrations/${name}.sql`,import.meta.url),'utf8');
const allMigrations=[
 '0001_foundation','0002_auth','0003_booking','0004_notifications',
 '0005_performance','0006_admin_availability','0007_production_booking',
 '0008_production_notifications','0009_blocked_appointment_dates','0010_privacy_controls',
 '0011_adult_eligibility','0012_group_and_attendance_rules'
];
function database(){
 const db=new DatabaseSync(':memory:');
 db.exec('PRAGMA foreign_keys=ON');
 return db;
}
function apply(db,names){
 for(const name of names)db.exec(migration(name));
}
function addBaseBooking(db){
 db.exec(`
  INSERT INTO auth_users(id,email,created_at)
   VALUES('legacy-user','legacy@example.test',1);
  INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open)
   VALUES
    ('blocked-current',2000000000,2000003600,'ka',1),
    ('blocked-target',2000007200,2000010800,'ka',1),
    ('open-target',2000086400,2000090000,'ka',1);
  INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version)
   VALUES('legacy-appointment','legacy-user','blocked-current',1,1,'local-preview-v1');
 `);
}
function assertBlockedDateGuards(db){
 db.prepare(`INSERT INTO appointment_date_blocks(blocked_date,created_at,created_by)
  VALUES(date(2000000000,'unixepoch','+4 hours'),2,'legacy-user')`).run();
 assert.deepEqual(
  {...db.prepare("SELECT id,status,slot_id FROM appointments WHERE id='legacy-appointment'").get()},
  {id:'legacy-appointment',status:'booked',slot_id:'blocked-current'}
 );
 assert.throws(()=>db.prepare(`INSERT INTO appointments(
   id,user_id,slot_id,created_at,updated_at,policy_version
  ) VALUES('blocked-insert','legacy-user','blocked-target',3,3,'local-preview-v1')`).run(),
  /blocked_date/
 );
 assert.throws(()=>db.prepare(
  "UPDATE appointments SET slot_id='blocked-target',updated_at=4 WHERE id='legacy-appointment'"
 ).run(),/blocked_date/);
 assert.equal(db.prepare(
  "UPDATE appointments SET slot_id='open-target',updated_at=5 WHERE id='legacy-appointment'"
 ).run().changes,1);
}

test('schema 1 upgrades through 12 with legacy availability and appointments preserved',()=>{
 const db=database();
 db.exec(migration('0001_foundation'));
 db.prepare(`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open)
  VALUES('blocked-current',2000000000,2000003600,'ka',1)`).run();
 apply(db,allMigrations.slice(1,3));
 db.prepare("INSERT INTO auth_users(id,email,created_at) VALUES('legacy-user','legacy@example.test',1)").run();
 db.prepare(`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open)
  VALUES('blocked-target',2000007200,2000010800,'ka',1),('open-target',2000086400,2000090000,'ka',1)`).run();
 db.prepare(`INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version)
  VALUES('legacy-appointment','legacy-user','blocked-current',1,1,'local-preview-v1')`).run();
 apply(db,allMigrations.slice(3));

 assert.equal(db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'12');
 assert.deepEqual({...db.prepare("SELECT starts_at,ends_at,session_language,is_open,modality,format FROM appointment_slots WHERE id='blocked-current'").get()},
  {starts_at:2000000000,ends_at:2000003600,session_language:'ka',is_open:1,modality:'individual',format:'online'});
 assert.equal(db.prepare("SELECT status,slot_id FROM appointments WHERE id='legacy-appointment'").get().status,'booked');
 assert.equal(db.prepare("SELECT adult_eligibility_confirmed_at FROM appointments WHERE id='legacy-appointment'").get().adult_eligibility_confirmed_at,null);
 assertBlockedDateGuards(db);
 db.close();
});

test('schema 8 upgrades through 12 and preserves blocked-date enforcement and historical bookings',()=>{
 const db=database();
 apply(db,allMigrations.slice(0,8));
 assert.equal(db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'8');
 addBaseBooking(db);
 db.prepare("UPDATE appointments SET customer_terms_version='production-v1' WHERE id='legacy-appointment'").run();
 db.prepare(`INSERT INTO appointment_notification_preferences(
  user_id,email_enabled,reminders_enabled,language,consent_version,consented_at,updated_at
 ) VALUES('legacy-user',1,0,'ka','notification-v1',2,2)`).run();
 db.exec(migration('0009_blocked_appointment_dates'));
 db.exec(migration('0010_privacy_controls'));
 db.exec(migration('0011_adult_eligibility'));
 db.exec(migration('0012_group_and_attendance_rules'));
 assert.equal(db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'12');
 assertBlockedDateGuards(db);
 assert.equal(db.prepare("SELECT status,slot_id FROM appointments WHERE id='legacy-appointment'").get().status,'booked');
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM appointment_document_acceptances").get().count,0);
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM appointment_notification_consent_events").get().count,0);
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM privacy_retention_rules WHERE retention_days IS NOT NULL").get().count,0);
 db.close();
});

test('schema 12 enforces group capacity, non-group exclusivity, and payable-fee consistency in SQLite',()=>{
 const db=database();apply(db,allMigrations);
 for(let i=1;i<=10;i++)db.prepare('INSERT INTO auth_users(id,email,created_at) VALUES(?,?,1)').run(`user-${i}`,`user${i}@example.test`);
 db.prepare(`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,is_group)
  VALUES('group-slot',2000000000,2000003600,'ka',1,1)`).run();
 assert.throws(()=>db.prepare(`INSERT INTO appointment_slots(
  id,starts_at,ends_at,session_language,is_open,modality,is_group
 ) VALUES('invalid-group',2000010000,2000013600,'ka',1,'couples',1)`).run(),/invalid_group_modality/);
 const insert=db.prepare(`INSERT INTO appointments(id,user_id,slot_id,created_at,updated_at,policy_version)
  VALUES(?,?,?,1,1,'local-preview-v1')`);
 for(let i=1;i<=8;i++)insert.run(`group-${i}`,`user-${i}`,'group-slot');
 assert.throws(()=>insert.run('group-9','user-9','group-slot'),/group_full/);
 db.prepare(`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open)
  VALUES('individual-slot',2000007200,2000010800,'ka',1)`).run();
 db.prepare(`INSERT INTO appointment_slots(id,starts_at,ends_at,session_language,is_open,is_group)
  VALUES('fee-group',2000014400,2000018000,'ka',1,1)`).run();
 insert.run('individual-9','user-9','individual-slot');
 assert.throws(()=>db.prepare("UPDATE appointments SET slot_id='group-slot' WHERE id='individual-9'").run(),/group_full/);
 assert.throws(()=>insert.run('individual-duplicate','user-10','individual-slot'),/slot_taken/);
 db.prepare(`UPDATE appointments SET fee_payable_gel=60,fee_payable_reason='no_show',no_show_at=2
  WHERE id='group-1'`).run();
 assert.throws(()=>db.prepare("UPDATE appointments SET fee_payable_gel=NULL WHERE id='group-1'").run(),/fee_record_inconsistent/);
 assert.throws(()=>db.prepare("UPDATE appointments SET fee_payable_gel=75 WHERE id='group-1'").run(),/fee_record_inconsistent/);
 assert.throws(()=>db.prepare(`INSERT INTO appointments(
  id,user_id,slot_id,status,created_at,updated_at,policy_version,fee_payable_gel,fee_payable_reason,no_show_at
 ) VALUES('invalid-fee','user-10','fee-group','booked',1,1,'local-preview-v1',75,'no_show',2)`).run(),/fee_record_inconsistent/);
 db.close();
});

test('schema 13 preserves legacy appointments and starts review conservatively',()=>{
 const db=database();
 apply(db,allMigrations.slice(0,3));
 addBaseBooking(db);
 apply(db,allMigrations.slice(3));
 const before=db.prepare('SELECT * FROM appointments').get();
 apply(db,['0013_practice_rules']);
 const after=db.prepare('SELECT * FROM appointments').get();
 for(const key of Object.keys(before))assert.equal(after[key],before[key]);
 assert.equal(after.resolution,null);
 assert.equal(db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'13');
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM practice_retention_review WHERE review_at<=unixepoch() AND category='accounts'").get().n,0);
 db.close();
});
