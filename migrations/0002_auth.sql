-- Authentication foundation. No clinical data. Production remains gated.
CREATE TABLE auth_users (
  id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'customer' CHECK(role IN ('customer','admin')),
  created_at INTEGER NOT NULL, disabled INTEGER NOT NULL DEFAULT 0 CHECK(disabled IN (0,1))
);
CREATE TABLE auth_google (
  subject TEXT PRIMARY KEY, user_id TEXT NOT NULL UNIQUE REFERENCES auth_users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
CREATE TABLE auth_sessions (
  digest TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);
CREATE INDEX auth_sessions_expiry ON auth_sessions(expires_at);
CREATE TABLE auth_email_challenges (
  digest TEXT PRIMARY KEY, email TEXT NOT NULL, proof TEXT NOT NULL,
  expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE auth_google_states (
  digest TEXT PRIMARY KEY, verifier TEXT NOT NULL, nonce TEXT NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE TABLE auth_google_pending (
  digest TEXT PRIMARY KEY, subject TEXT NOT NULL, email TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE auth_limits (
  key TEXT PRIMARY KEY, hits INTEGER NOT NULL, expires_at INTEGER NOT NULL
);
UPDATE app_metadata SET value='2' WHERE key='schema_version';
