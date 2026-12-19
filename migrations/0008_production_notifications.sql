-- Production notification consent, durable delivery outbox and provider suppression.
CREATE TABLE appointment_notification_preferences (
  user_id TEXT PRIMARY KEY REFERENCES auth_users(id) ON DELETE CASCADE,
  email_enabled INTEGER NOT NULL DEFAULT 0 CHECK(email_enabled IN (0,1)),
  reminders_enabled INTEGER NOT NULL DEFAULT 0 CHECK(reminders_enabled IN (0,1)),
  language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('ka','en','ru')),
  consent_version TEXT,
  consented_at INTEGER,
  updated_at INTEGER NOT NULL,
  CHECK(reminders_enabled=0 OR email_enabled=1),
  CHECK(email_enabled=0 OR (consent_version='notification-v1' AND consented_at IS NOT NULL))
);

CREATE TABLE notification_admin_recipients (
  email TEXT PRIMARY KEY CHECK(email=lower(email) AND instr(email,'@')>1 AND instr(email,'example.test')=0),
  language TEXT NOT NULL DEFAULT 'en' CHECK(language IN ('ka','en','ru')),
  enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE notification_suppressions (
  email TEXT PRIMARY KEY CHECK(email=lower(email) AND instr(email,'@')>1),
  reason TEXT NOT NULL CHECK(reason IN ('bounce','complaint','provider_suppression','operator')),
  source_event_id TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE notification_outbox (
  id TEXT PRIMARY KEY,
  appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  slot_id TEXT NOT NULL REFERENCES appointment_slots(id),
  kind TEXT NOT NULL CHECK(kind IN ('booked','cancelled','rescheduled','reminder24','reminder1')),
  audience TEXT NOT NULL CHECK(audience IN ('customer','admin')),
  recipient_user_id TEXT REFERENCES auth_users(id),
  recipient_email TEXT,
  language TEXT NOT NULL CHECK(language IN ('ka','en','ru')),
  idempotency_key TEXT NOT NULL UNIQUE,
  due_at INTEGER NOT NULL,
  next_attempt_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK(status IN ('pending','processing','retry','sent','delivered','failed','suppressed')),
  attempts INTEGER NOT NULL DEFAULT 0 CHECK(attempts>=0),
  claim_token TEXT,
  lease_until INTEGER,
  provider_id TEXT UNIQUE,
  last_error_code TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  CHECK(
    (audience='customer' AND recipient_user_id IS NOT NULL AND recipient_email IS NULL) OR
    (audience='admin' AND recipient_user_id IS NULL AND recipient_email IS NOT NULL)
  ),
  CHECK(
    (status='processing' AND claim_token IS NOT NULL AND lease_until IS NOT NULL) OR
    (status!='processing' AND claim_token IS NULL AND lease_until IS NULL)
  )
);
CREATE INDEX notification_outbox_due ON notification_outbox(status,next_attempt_at,due_at);
CREATE INDEX notification_outbox_appointment ON notification_outbox(appointment_id,status);
CREATE INDEX notification_outbox_recipient ON notification_outbox(recipient_user_id,status);

CREATE TABLE notification_webhook_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  provider_id TEXT,
  received_at INTEGER NOT NULL,
  processed_at INTEGER
);

CREATE TRIGGER production_notification_booking AFTER INSERT ON appointments
WHEN NEW.status='booked' AND NEW.customer_terms_version='production-v1'
BEGIN
  INSERT INTO notification_outbox(
    id,appointment_id,slot_id,kind,audience,recipient_user_id,language,idempotency_key,
    due_at,next_attempt_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.id,NEW.slot_id,'booked','customer',u.id,p.language,
    'appointment:'||NEW.id||':booked:customer:'||lower(hex(randomblob(8))),
    NEW.updated_at,NEW.updated_at,'pending',NEW.updated_at,NEW.updated_at
  FROM auth_users u JOIN appointment_notification_preferences p ON p.user_id=u.id
  WHERE u.id=NEW.user_id AND u.disabled=0 AND p.email_enabled=1;

  INSERT INTO notification_outbox(
    id,appointment_id,slot_id,kind,audience,recipient_email,language,idempotency_key,
    due_at,next_attempt_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.id,NEW.slot_id,'booked','admin',r.email,r.language,
    'appointment:'||NEW.id||':booked:admin:'||r.email||':'||lower(hex(randomblob(8))),
    NEW.updated_at,NEW.updated_at,'pending',NEW.updated_at,NEW.updated_at
  FROM notification_admin_recipients r WHERE r.enabled=1;

  INSERT INTO notification_outbox(
    id,appointment_id,slot_id,kind,audience,recipient_user_id,language,idempotency_key,
    due_at,next_attempt_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.id,NEW.slot_id,r.kind,'customer',u.id,p.language,
    'appointment:'||NEW.id||':'||r.kind||':'||NEW.slot_id||':'||lower(hex(randomblob(8))),
    s.starts_at-r.offset,s.starts_at-r.offset,'pending',NEW.updated_at,NEW.updated_at
  FROM auth_users u
  JOIN appointment_notification_preferences p ON p.user_id=u.id
  JOIN appointment_slots s ON s.id=NEW.slot_id
  CROSS JOIN (SELECT 'reminder24' AS kind,86400 AS offset UNION ALL SELECT 'reminder1',3600) r
  WHERE u.id=NEW.user_id AND u.disabled=0 AND p.email_enabled=1 AND p.reminders_enabled=1
    AND s.starts_at-r.offset>=NEW.updated_at;
END;

CREATE TRIGGER production_notification_cancel AFTER UPDATE OF status ON appointments
WHEN OLD.status='booked' AND NEW.status='cancelled' AND NEW.customer_terms_version='production-v1'
BEGIN
  UPDATE notification_outbox SET status='suppressed',last_error_code='appointment_changed',updated_at=NEW.updated_at
  WHERE appointment_id=NEW.id AND status IN ('pending','retry');

  INSERT INTO notification_outbox(
    id,appointment_id,slot_id,kind,audience,recipient_user_id,language,idempotency_key,
    due_at,next_attempt_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.id,NEW.slot_id,'cancelled','customer',u.id,p.language,
    'appointment:'||NEW.id||':cancelled:customer:'||lower(hex(randomblob(8))),
    NEW.updated_at,NEW.updated_at,'pending',NEW.updated_at,NEW.updated_at
  FROM auth_users u JOIN appointment_notification_preferences p ON p.user_id=u.id
  WHERE u.id=NEW.user_id AND u.disabled=0 AND p.email_enabled=1;

  INSERT INTO notification_outbox(
    id,appointment_id,slot_id,kind,audience,recipient_email,language,idempotency_key,
    due_at,next_attempt_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.id,NEW.slot_id,'cancelled','admin',r.email,r.language,
    'appointment:'||NEW.id||':cancelled:admin:'||r.email||':'||lower(hex(randomblob(8))),
    NEW.updated_at,NEW.updated_at,'pending',NEW.updated_at,NEW.updated_at
  FROM notification_admin_recipients r WHERE r.enabled=1;
END;

CREATE TRIGGER production_notification_reschedule AFTER UPDATE OF slot_id ON appointments
WHEN OLD.slot_id<>NEW.slot_id AND NEW.status='booked' AND NEW.customer_terms_version='production-v1'
BEGIN
  UPDATE notification_outbox SET status='suppressed',last_error_code='appointment_changed',updated_at=NEW.updated_at
  WHERE appointment_id=NEW.id AND status IN ('pending','retry');

  INSERT INTO notification_outbox(
    id,appointment_id,slot_id,kind,audience,recipient_user_id,language,idempotency_key,
    due_at,next_attempt_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.id,NEW.slot_id,'rescheduled','customer',u.id,p.language,
    'appointment:'||NEW.id||':rescheduled:'||NEW.slot_id||':customer:'||lower(hex(randomblob(8))),
    NEW.updated_at,NEW.updated_at,'pending',NEW.updated_at,NEW.updated_at
  FROM auth_users u JOIN appointment_notification_preferences p ON p.user_id=u.id
  WHERE u.id=NEW.user_id AND u.disabled=0 AND p.email_enabled=1;

  INSERT INTO notification_outbox(
    id,appointment_id,slot_id,kind,audience,recipient_email,language,idempotency_key,
    due_at,next_attempt_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.id,NEW.slot_id,'rescheduled','admin',r.email,r.language,
    'appointment:'||NEW.id||':rescheduled:'||NEW.slot_id||':admin:'||r.email||':'||lower(hex(randomblob(8))),
    NEW.updated_at,NEW.updated_at,'pending',NEW.updated_at,NEW.updated_at
  FROM notification_admin_recipients r WHERE r.enabled=1;

  INSERT INTO notification_outbox(
    id,appointment_id,slot_id,kind,audience,recipient_user_id,language,idempotency_key,
    due_at,next_attempt_at,status,created_at,updated_at
  )
  SELECT lower(hex(randomblob(16))),NEW.id,NEW.slot_id,r.kind,'customer',u.id,p.language,
    'appointment:'||NEW.id||':'||r.kind||':'||NEW.slot_id||':'||lower(hex(randomblob(8))),
    s.starts_at-r.offset,s.starts_at-r.offset,'pending',NEW.updated_at,NEW.updated_at
  FROM auth_users u
  JOIN appointment_notification_preferences p ON p.user_id=u.id
  JOIN appointment_slots s ON s.id=NEW.slot_id
  CROSS JOIN (SELECT 'reminder24' AS kind,86400 AS offset UNION ALL SELECT 'reminder1',3600) r
  WHERE u.id=NEW.user_id AND u.disabled=0 AND p.email_enabled=1 AND p.reminders_enabled=1
    AND s.starts_at-r.offset>=NEW.updated_at;
END;

CREATE TRIGGER production_notification_preferences AFTER UPDATE OF email_enabled,reminders_enabled
ON appointment_notification_preferences
BEGIN
  UPDATE notification_outbox SET status='suppressed',last_error_code='preference_withdrawn',updated_at=NEW.updated_at
  WHERE recipient_user_id=NEW.user_id AND status IN ('pending','retry')
    AND ((NEW.email_enabled=0) OR (kind IN ('reminder24','reminder1') AND NEW.reminders_enabled=0));
END;

UPDATE app_metadata SET value='8' WHERE key='schema_version';
