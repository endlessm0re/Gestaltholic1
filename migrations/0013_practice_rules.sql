-- Existing bookings keep their original status and accepted policy hashes.
ALTER TABLE appointments ADD COLUMN resolution TEXT CHECK(resolution IN
 ('prepayment_review','practice_review','makeup_due','force_client','force_practice',
  'refunded','credit_issued','credit_used','no_prepayment','makeup_done','transfer_done'));
ALTER TABLE appointments ADD COLUMN resolution_by TEXT REFERENCES auth_users(id) ON DELETE SET NULL;
ALTER TABLE appointments ADD COLUMN resolution_at INTEGER;
CREATE TABLE appointment_resolution_events (
 id INTEGER PRIMARY KEY,
 appointment_id TEXT NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
 previous_state TEXT, resolution TEXT NOT NULL,
 previous_fee_reason TEXT, actor_id TEXT REFERENCES auth_users(id) ON DELETE SET NULL,
 recorded_at INTEGER NOT NULL
);
CREATE INDEX resolution_history ON appointment_resolution_events(appointment_id,id);
CREATE TRIGGER record_appointment_resolution AFTER UPDATE OF resolution ON appointments
WHEN NEW.resolution IS NOT OLD.resolution
BEGIN
 SELECT CASE WHEN NEW.status<>'cancelled' OR NEW.fee_payable_gel IS NOT NULL
   OR NEW.fee_payable_reason IS NOT NULL OR NEW.no_show_at IS NOT NULL OR NEW.resolution_at IS NULL
   OR (NEW.resolution<>'prepayment_review' AND NOT EXISTS(
    SELECT 1 FROM auth_users WHERE id=NEW.resolution_by AND role='admin' AND disabled=0))
   THEN RAISE(ABORT,'invalid_resolution') END;
 INSERT INTO appointment_resolution_events(appointment_id,previous_state,resolution,previous_fee_reason,actor_id,recorded_at)
 VALUES(NEW.id,OLD.resolution,NEW.resolution,OLD.fee_payable_reason,NEW.resolution_by,NEW.resolution_at);
END;

-- Never infer an old account's last use from the creation date.
ALTER TABLE auth_users ADD COLUMN last_activity_at INTEGER;
ALTER TABLE auth_users ADD COLUMN retention_baseline INTEGER;
UPDATE auth_users SET retention_baseline=unixepoch();
CREATE TRIGGER account_sign_in AFTER INSERT ON auth_sessions
BEGIN
 UPDATE auth_users SET last_activity_at=max(coalesce(last_activity_at,0),unixepoch())
 WHERE id=NEW.user_id AND role='customer';
END;
CREATE INDEX appointment_retention_end ON appointment_slots(ends_at);
-- Tbilisi calendar anniversary. Clamp 29 February to 28 February in the following year.
CREATE VIEW practice_retention_review AS
WITH records(category,record_id,user_id,anchor) AS (
 SELECT 'accounts',u.id,u.id,max(u.created_at,coalesce(u.last_activity_at,0),coalesce(u.retention_baseline,0))
 FROM auth_users u WHERE u.role='customer'
 UNION ALL
 SELECT 'appointments',a.id,a.user_id,s.ends_at FROM appointments a JOIN appointment_slots s ON s.id=a.slot_id
)
SELECT category,record_id,user_id,anchor,
 unixepoch(anchor,'unixepoch','+4 hours','+12 months',
   CASE WHEN strftime('%m-%d',anchor,'unixepoch','+4 hours')='02-29' THEN '-1 day' ELSE '+0 days' END,
   '-4 hours') AS review_at
FROM records;
UPDATE app_metadata SET value='13' WHERE key='schema_version';
