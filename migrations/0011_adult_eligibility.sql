ALTER TABLE appointments
  ADD COLUMN adult_eligibility_confirmed_at INTEGER
  CHECK(adult_eligibility_confirmed_at IS NULL OR adult_eligibility_confirmed_at > 0);

UPDATE app_metadata SET value='11' WHERE key='schema_version';
