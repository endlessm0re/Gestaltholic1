-- Local appointment foundation: single practitioner, no clinical information.
ALTER TABLE appointment_slots ADD COLUMN modality TEXT NOT NULL DEFAULT 'individual' CHECK(modality IN ('individual','couples'));
ALTER TABLE appointment_slots ADD COLUMN format TEXT NOT NULL DEFAULT 'online' CHECK(format IN ('online','offline'));
CREATE TABLE appointments (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL REFERENCES auth_users(id),
 slot_id TEXT NOT NULL REFERENCES appointment_slots(id),
 status TEXT NOT NULL DEFAULT 'booked' CHECK(status IN ('booked','cancelled')),
 created_at INTEGER NOT NULL,
 updated_at INTEGER NOT NULL,
 policy_version TEXT NOT NULL CHECK(policy_version='local-preview-v1')
);
CREATE UNIQUE INDEX appointment_active_slot ON appointments(slot_id) WHERE status='booked';
CREATE INDEX appointment_user_idx ON appointments(user_id,created_at);
-- Prevent overlapping availability, including across languages and modalities.
CREATE TRIGGER appointment_slots_no_overlap BEFORE INSERT ON appointment_slots
WHEN EXISTS(SELECT 1 FROM appointment_slots s WHERE NEW.starts_at<s.ends_at AND NEW.ends_at>s.starts_at)
BEGIN SELECT RAISE(ABORT,'slot_overlap'); END;
-- Slot timing and type cannot change; close/reopen a slot instead.
CREATE TRIGGER appointment_slots_immutable BEFORE UPDATE OF starts_at,ends_at,session_language,modality,format ON appointment_slots
BEGIN SELECT RAISE(ABORT,'slot_immutable'); END;
CREATE TRIGGER appointment_insert_overlap BEFORE INSERT ON appointments WHEN NEW.status='booked' AND EXISTS(
 SELECT 1 FROM appointments a JOIN appointment_slots old ON old.id=a.slot_id JOIN appointment_slots target ON target.id=NEW.slot_id
 WHERE a.status='booked' AND target.starts_at<old.ends_at AND target.ends_at>old.starts_at)
BEGIN SELECT RAISE(ABORT,'appointment_overlap'); END;
CREATE TRIGGER appointment_update_overlap BEFORE UPDATE OF slot_id,status ON appointments WHEN NEW.status='booked' AND EXISTS(
 SELECT 1 FROM appointments a JOIN appointment_slots old ON old.id=a.slot_id JOIN appointment_slots target ON target.id=NEW.slot_id
 WHERE a.status='booked' AND a.id<>NEW.id AND target.starts_at<old.ends_at AND target.ends_at>old.starts_at)
BEGIN SELECT RAISE(ABORT,'appointment_overlap'); END;
UPDATE app_metadata SET value='3' WHERE key='schema_version';
