CREATE TABLE appointment_document_acceptances (
  appointment_id TEXT PRIMARY KEY NOT NULL REFERENCES appointments(id) ON DELETE CASCADE,
  terms_version TEXT NOT NULL CHECK(length(trim(terms_version))>0),
  privacy_version TEXT NOT NULL CHECK(length(trim(privacy_version))>0),
  language TEXT NOT NULL CHECK(language IN ('ka','en','ru')),
  terms_content_sha256 TEXT NOT NULL
    CHECK(length(terms_content_sha256)=64 AND terms_content_sha256=lower(terms_content_sha256)
      AND terms_content_sha256 NOT GLOB '*[^0-9a-f]*'),
  privacy_content_sha256 TEXT NOT NULL
    CHECK(length(privacy_content_sha256)=64 AND privacy_content_sha256=lower(privacy_content_sha256)
      AND privacy_content_sha256 NOT GLOB '*[^0-9a-f]*'),
  accepted_at INTEGER NOT NULL
);
CREATE INDEX appointment_document_version_idx ON appointment_document_acceptances(terms_version,privacy_version,language);
CREATE TRIGGER appointment_document_acceptance_immutable
BEFORE UPDATE ON appointment_document_acceptances
BEGIN SELECT RAISE(ABORT,'document_acceptance_immutable'); END;

CREATE TABLE appointment_notification_consent_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
  change_kind TEXT NOT NULL CHECK(change_kind IN (
    'preferences_initialized','consent_granted','consent_withdrawn',
    'consent_renewed','reminders_enabled','reminders_disabled','preferences_changed'
  )),
  email_enabled INTEGER NOT NULL CHECK(email_enabled IN (0,1)),
  reminders_enabled INTEGER NOT NULL CHECK(reminders_enabled IN (0,1)),
  language TEXT NOT NULL CHECK(language IN ('ka','en','ru')),
  consent_version TEXT,
  consented_at INTEGER,
  changed_at INTEGER NOT NULL,
  CHECK(reminders_enabled=0 OR email_enabled=1)
);
CREATE INDEX notification_consent_events_user ON appointment_notification_consent_events(user_id,changed_at);

CREATE TRIGGER notification_consent_insert
AFTER INSERT ON appointment_notification_preferences
BEGIN
  INSERT INTO appointment_notification_consent_events(
    user_id,change_kind,email_enabled,reminders_enabled,language,consent_version,consented_at,changed_at
  ) VALUES(
    NEW.user_id,
    CASE WHEN NEW.email_enabled=1 THEN 'consent_granted' ELSE 'preferences_initialized' END,
    NEW.email_enabled,NEW.reminders_enabled,NEW.language,NEW.consent_version,NEW.consented_at,NEW.updated_at
  );
END;

CREATE TRIGGER notification_consent_update
AFTER UPDATE OF email_enabled,reminders_enabled,language,consent_version,consented_at
ON appointment_notification_preferences
WHEN OLD.email_enabled<>NEW.email_enabled
  OR OLD.reminders_enabled<>NEW.reminders_enabled
  OR OLD.language<>NEW.language
  OR OLD.consent_version IS NOT NEW.consent_version
  OR OLD.consented_at IS NOT NEW.consented_at
BEGIN
  INSERT INTO appointment_notification_consent_events(
    user_id,change_kind,email_enabled,reminders_enabled,language,consent_version,consented_at,changed_at
  ) VALUES(
    NEW.user_id,
    CASE
      WHEN OLD.email_enabled=0 AND NEW.email_enabled=1 THEN 'consent_granted'
      WHEN OLD.email_enabled=1 AND NEW.email_enabled=0 THEN 'consent_withdrawn'
      WHEN OLD.reminders_enabled=0 AND NEW.reminders_enabled=1 THEN 'reminders_enabled'
      WHEN OLD.reminders_enabled=1 AND NEW.reminders_enabled=0 THEN 'reminders_disabled'
      WHEN NEW.email_enabled=1 AND OLD.consented_at IS NOT NEW.consented_at THEN 'consent_renewed'
      ELSE 'preferences_changed'
    END,
    NEW.email_enabled,NEW.reminders_enabled,NEW.language,NEW.consent_version,NEW.consented_at,NEW.updated_at
  );
END;

CREATE TABLE privacy_deletion_requests (
  id TEXT PRIMARY KEY,
  subject_user_id TEXT REFERENCES auth_users(id) ON DELETE SET NULL,
  source TEXT NOT NULL CHECK(source IN ('customer_request','administrator_initiated')),
  status TEXT NOT NULL DEFAULT 'pending_review'
    CHECK(status IN ('pending_review','reviewed_no_action','rejected')),
  requested_by TEXT REFERENCES auth_users(id) ON DELETE SET NULL,
  reviewed_by TEXT REFERENCES auth_users(id) ON DELETE SET NULL,
  created_at INTEGER NOT NULL,
  reviewed_at INTEGER,
  CHECK(
    (status='pending_review' AND reviewed_by IS NULL AND reviewed_at IS NULL) OR
    (status!='pending_review' AND reviewed_at IS NOT NULL)
  ),
  CHECK(reviewed_by IS NULL OR requested_by IS NULL OR reviewed_by<>requested_by)
);
CREATE UNIQUE INDEX privacy_deletion_pending_subject
  ON privacy_deletion_requests(subject_user_id) WHERE status='pending_review';
CREATE INDEX privacy_deletion_requests_created ON privacy_deletion_requests(created_at DESC);

CREATE TABLE privacy_admin_audit_log (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT REFERENCES auth_users(id) ON DELETE SET NULL,
  action TEXT NOT NULL CHECK(action IN (
    'data_export','deletion_request_staged','deletion_request_reviewed','retention_rule_updated'
  )),
  subject_user_id TEXT REFERENCES auth_users(id) ON DELETE SET NULL,
  request_id TEXT REFERENCES privacy_deletion_requests(id) ON DELETE SET NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL
);
CREATE INDEX privacy_admin_audit_recent ON privacy_admin_audit_log(created_at DESC);
CREATE INDEX privacy_admin_audit_subject ON privacy_admin_audit_log(subject_user_id,created_at);

CREATE TABLE privacy_retention_rules (
  category TEXT PRIMARY KEY CHECK(category IN (
    'accounts','authentication_security','appointments','notification_preferences',
    'notification_outbox','notification_suppressions','notification_webhook_events',
    'notification_consent_history','privacy_deletion_requests','privacy_admin_audit'
  )),
  retention_days INTEGER CHECK(retention_days IS NULL OR (typeof(retention_days)='integer' AND retention_days>0)),
  approval_reference TEXT CHECK(approval_reference IS NULL OR
    (length(approval_reference) BETWEEN 1 AND 120 AND approval_reference NOT GLOB '*[^A-Za-z0-9._:/-]*')),
  configured_by TEXT REFERENCES auth_users(id) ON DELETE SET NULL,
  configured_at INTEGER,
  CHECK(
    (retention_days IS NULL AND approval_reference IS NULL AND configured_by IS NULL AND configured_at IS NULL) OR
    (retention_days IS NOT NULL AND approval_reference IS NOT NULL AND length(trim(approval_reference))>0
      AND configured_at IS NOT NULL)
  )
);
INSERT INTO privacy_retention_rules(category) VALUES
  ('accounts'),
  ('authentication_security'),
  ('appointments'),
  ('notification_preferences'),
  ('notification_outbox'),
  ('notification_suppressions'),
  ('notification_webhook_events'),
  ('notification_consent_history'),
  ('privacy_deletion_requests'),
  ('privacy_admin_audit');

UPDATE app_metadata SET value='10' WHERE key='schema_version';
