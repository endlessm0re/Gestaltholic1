-- Local-only notification preview. No external email delivery or real addresses.
ALTER TABLE appointments ADD COLUMN notification_language TEXT NOT NULL DEFAULT 'en' CHECK(notification_language IN ('ka','en','ru'));
CREATE TABLE appointment_notifications (
 id INTEGER PRIMARY KEY,
 appointment_id TEXT NOT NULL REFERENCES appointments(id),
 slot_id TEXT NOT NULL REFERENCES appointment_slots(id),
 kind TEXT NOT NULL CHECK(kind IN ('booked','cancelled','rescheduled','reminder24','reminder1')),
 audience TEXT NOT NULL CHECK(audience IN ('customer','admin')),
 recipient TEXT NOT NULL CHECK(substr(recipient,-13)='@example.test'),
 language TEXT NOT NULL CHECK(language IN ('ka','en','ru')),
 created_at INTEGER NOT NULL,
 due_at INTEGER NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('pending','simulated','skipped')),
 processed_at INTEGER,
 CHECK((status='pending' AND processed_at IS NULL) OR (status!='pending' AND processed_at IS NOT NULL))
);
CREATE INDEX notification_due ON appointment_notifications(status,due_at);
CREATE INDEX notification_appointment ON appointment_notifications(appointment_id,status);
CREATE TRIGGER notification_booking AFTER INSERT ON appointments WHEN NEW.status='booked'
BEGIN
 INSERT INTO appointment_notifications(appointment_id,slot_id,kind,audience,recipient,language,created_at,due_at,status,processed_at)
 SELECT NEW.id,NEW.slot_id,'booked',a.audience,CASE a.audience WHEN 'customer' THEN u.email ELSE 'admin@example.test' END,
 CASE a.audience WHEN 'customer' THEN NEW.notification_language ELSE 'en' END,NEW.updated_at,NEW.updated_at,'simulated',NEW.updated_at
 FROM auth_users u CROSS JOIN (SELECT 'customer' AS audience UNION ALL SELECT 'admin') a
 WHERE u.id=NEW.user_id AND substr(u.email,-13)='@example.test';
 INSERT INTO appointment_notifications(appointment_id,slot_id,kind,audience,recipient,language,created_at,due_at,status)
 SELECT NEW.id,NEW.slot_id,r.kind,'customer',u.email,NEW.notification_language,NEW.updated_at,s.starts_at-r.offset,'pending'
 FROM auth_users u JOIN appointment_slots s ON s.id=NEW.slot_id
 CROSS JOIN (SELECT 'reminder24' AS kind,86400 AS offset UNION ALL SELECT 'reminder1',3600) r
 WHERE u.id=NEW.user_id AND substr(u.email,-13)='@example.test' AND s.starts_at-r.offset>=NEW.updated_at;
END;
CREATE TRIGGER notification_cancel AFTER UPDATE OF status ON appointments WHEN OLD.status='booked' AND NEW.status='cancelled'
BEGIN
 UPDATE appointment_notifications SET status='skipped',processed_at=NEW.updated_at
 WHERE appointment_id=NEW.id AND status='pending';
 INSERT INTO appointment_notifications(appointment_id,slot_id,kind,audience,recipient,language,created_at,due_at,status,processed_at)
 SELECT NEW.id,NEW.slot_id,'cancelled',a.audience,CASE a.audience WHEN 'customer' THEN u.email ELSE 'admin@example.test' END,
 CASE a.audience WHEN 'customer' THEN NEW.notification_language ELSE 'en' END,NEW.updated_at,NEW.updated_at,'simulated',NEW.updated_at
 FROM auth_users u CROSS JOIN (SELECT 'customer' AS audience UNION ALL SELECT 'admin') a
 WHERE u.id=NEW.user_id AND substr(u.email,-13)='@example.test';
END;
CREATE TRIGGER notification_move AFTER UPDATE OF slot_id ON appointments WHEN OLD.slot_id<>NEW.slot_id AND NEW.status='booked'
BEGIN
 UPDATE appointment_notifications SET status='skipped',processed_at=NEW.updated_at
 WHERE appointment_id=NEW.id AND status='pending';
 INSERT INTO appointment_notifications(appointment_id,slot_id,kind,audience,recipient,language,created_at,due_at,status,processed_at)
 SELECT NEW.id,NEW.slot_id,'rescheduled',a.audience,CASE a.audience WHEN 'customer' THEN u.email ELSE 'admin@example.test' END,
 CASE a.audience WHEN 'customer' THEN NEW.notification_language ELSE 'en' END,NEW.updated_at,NEW.updated_at,'simulated',NEW.updated_at
 FROM auth_users u CROSS JOIN (SELECT 'customer' AS audience UNION ALL SELECT 'admin') a
 WHERE u.id=NEW.user_id AND substr(u.email,-13)='@example.test';
 INSERT INTO appointment_notifications(appointment_id,slot_id,kind,audience,recipient,language,created_at,due_at,status)
 SELECT NEW.id,NEW.slot_id,r.kind,'customer',u.email,NEW.notification_language,NEW.updated_at,s.starts_at-r.offset,'pending'
 FROM auth_users u JOIN appointment_slots s ON s.id=NEW.slot_id
 CROSS JOIN (SELECT 'reminder24' AS kind,86400 AS offset UNION ALL SELECT 'reminder1',3600) r
 WHERE u.id=NEW.user_id AND substr(u.email,-13)='@example.test' AND s.starts_at-r.offset>=NEW.updated_at;
END;
UPDATE app_metadata SET value='4' WHERE key='schema_version';
