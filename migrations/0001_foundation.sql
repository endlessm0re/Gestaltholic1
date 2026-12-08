-- Local foundation; no client or clinical data yet.
CREATE TABLE app_metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT INTO app_metadata (key,value) VALUES ('schema_version','1');
-- Appointment availability, without customer information. UTC epoch seconds.
CREATE TABLE appointment_slots (
  id TEXT PRIMARY KEY,
  starts_at INTEGER NOT NULL,
  ends_at INTEGER NOT NULL CHECK(ends_at > starts_at),
  session_language TEXT NOT NULL CHECK(session_language IN ('ka','ru')),
  is_open INTEGER NOT NULL DEFAULT 0 CHECK(is_open IN (0,1)),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  UNIQUE(starts_at,ends_at,session_language)
);
CREATE INDEX appointment_slots_start_idx ON appointment_slots(starts_at);
