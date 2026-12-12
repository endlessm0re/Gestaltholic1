-- Index existing predicates; preserve all records and booking constraints.
CREATE INDEX auth_email_challenges_expiry ON auth_email_challenges(expires_at);
CREATE INDEX auth_google_states_expiry ON auth_google_states(expires_at);
CREATE INDEX auth_google_pending_expiry ON auth_google_pending(expires_at);
CREATE INDEX auth_limits_expiry ON auth_limits(expires_at);
CREATE INDEX appointment_open_start ON appointment_slots(starts_at) WHERE is_open=1;
CREATE INDEX appointment_slot_history ON appointments(slot_id);
UPDATE app_metadata SET value='5' WHERE key='schema_version';
