CREATE TABLE appointment_date_blocks (
 blocked_date TEXT PRIMARY KEY CHECK(date(blocked_date) IS NOT NULL AND date(blocked_date)=blocked_date),
 created_at INTEGER NOT NULL,
 created_by TEXT NOT NULL REFERENCES auth_users(id)
);
CREATE TRIGGER appointment_slot_blocked_date_insert
BEFORE INSERT ON appointment_slots
WHEN NEW.is_open=1 AND EXISTS(
 SELECT 1 FROM appointment_date_blocks b
 WHERE b.blocked_date=date(NEW.starts_at,'unixepoch','+4 hours')
)
BEGIN SELECT RAISE(ABORT,'blocked_date'); END;
CREATE TRIGGER appointment_slot_blocked_date_open
BEFORE UPDATE OF is_open ON appointment_slots
WHEN NEW.is_open=1 AND EXISTS(
 SELECT 1 FROM appointment_date_blocks b
 WHERE b.blocked_date=date(NEW.starts_at,'unixepoch','+4 hours')
)
BEGIN SELECT RAISE(ABORT,'blocked_date'); END;
UPDATE app_metadata SET value='6' WHERE key='schema_version';
