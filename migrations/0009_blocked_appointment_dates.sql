CREATE TRIGGER appointment_blocked_date_insert
BEFORE INSERT ON appointments
WHEN EXISTS(
 SELECT 1
 FROM appointment_slots s
 JOIN appointment_date_blocks b
   ON b.blocked_date=date(s.starts_at,'unixepoch','+4 hours')
 WHERE s.id=NEW.slot_id
)
BEGIN SELECT RAISE(ABORT,'blocked_date'); END;

CREATE TRIGGER appointment_blocked_date_reschedule
BEFORE UPDATE OF slot_id ON appointments
WHEN NEW.slot_id<>OLD.slot_id AND EXISTS(
 SELECT 1
 FROM appointment_slots s
 JOIN appointment_date_blocks b
   ON b.blocked_date=date(s.starts_at,'unixepoch','+4 hours')
 WHERE s.id=NEW.slot_id
)
BEGIN SELECT RAISE(ABORT,'blocked_date'); END;

UPDATE app_metadata SET value='9' WHERE key='schema_version';
