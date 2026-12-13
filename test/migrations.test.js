import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';

const migration=name=>readFileSync(new URL(`../migrations/${name}.sql`,import.meta.url),'utf8');
const allMigrations=[
 '0001_foundation','0002_auth','0003_booking','0004_notifications',
 '0005_performance','0006_admin_availability','0007_production_booking',
 '0008_production_notifications','0009_blocked_appointment_dates','0010_privacy_controls'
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

test('schema 1 upgrades through 10 with legacy availability and appointments preserved',()=>{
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

 assert.equal(db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'10');
 assert.deepEqual({...db.prepare("SELECT starts_at,ends_at,session_language,is_open,modality,format FROM appointment_slots WHERE id='blocked-current'").get()},
  {starts_at:2000000000,ends_at:2000003600,session_language:'ka',is_open:1,modality:'individual',format:'online'});
 assert.equal(db.prepare("SELECT status,slot_id FROM appointments WHERE id='legacy-appointment'").get().status,'booked');
 assertBlockedDateGuards(db);
 db.close();
});

test('schema 8 upgrades through 10 and blocks direct creation or rescheduling without changing booked rows',()=>{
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
 assert.equal(db.prepare("SELECT value FROM app_metadata WHERE key='schema_version'").get().value,'10');
 assertBlockedDateGuards(db);
 assert.equal(db.prepare("SELECT status,slot_id FROM appointments WHERE id='legacy-appointment'").get().status,'booked');
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM appointment_document_acceptances").get().count,0);
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM appointment_notification_consent_events").get().count,0);
 assert.equal(db.prepare("SELECT COUNT(*) AS count FROM privacy_retention_rules WHERE retention_days IS NOT NULL").get().count,0);
 db.close();
});
