ALTER TABLE appointment_slots
  ADD COLUMN is_group INTEGER NOT NULL DEFAULT 0 CHECK(is_group IN (0,1));

ALTER TABLE appointments
  ADD COLUMN fee_payable_gel INTEGER
    CHECK(fee_payable_gel IS NULL OR fee_payable_gel IN (60,75,130));
ALTER TABLE appointments
  ADD COLUMN fee_payable_reason TEXT
    CHECK(fee_payable_reason IS NULL OR fee_payable_reason IN ('late_cancellation','no_show'));
ALTER TABLE appointments
  ADD COLUMN no_show_at INTEGER
    CHECK(no_show_at IS NULL OR no_show_at > 0);

DROP INDEX appointment_active_slot;
CREATE UNIQUE INDEX appointment_active_slot_participant
  ON appointments(slot_id,user_id) WHERE status='booked';

DROP TRIGGER appointment_slots_immutable;
CREATE TRIGGER appointment_slots_immutable
BEFORE UPDATE OF starts_at,ends_at,session_language,modality,format,is_group ON appointment_slots
BEGIN SELECT RAISE(ABORT,'slot_immutable'); END;

CREATE TRIGGER appointment_group_modality_insert
BEFORE INSERT ON appointment_slots
WHEN NEW.is_group=1 AND NEW.modality<>'individual'
BEGIN SELECT RAISE(ABORT,'invalid_group_modality'); END;

DROP TRIGGER appointment_insert_overlap;
CREATE TRIGGER appointment_insert_overlap
BEFORE INSERT ON appointments
WHEN NEW.status='booked' AND EXISTS(
  SELECT 1
  FROM appointments a
  JOIN appointment_slots old ON old.id=a.slot_id
  JOIN appointment_slots target ON target.id=NEW.slot_id
  WHERE a.status='booked'
    AND target.starts_at<old.ends_at
    AND target.ends_at>old.starts_at
    AND NOT (target.id=old.id AND target.is_group=1)
)
BEGIN SELECT RAISE(ABORT,'appointment_overlap'); END;

DROP TRIGGER appointment_update_overlap;
CREATE TRIGGER appointment_update_overlap
BEFORE UPDATE OF slot_id,status ON appointments
WHEN NEW.status='booked' AND EXISTS(
  SELECT 1
  FROM appointments a
  JOIN appointment_slots old ON old.id=a.slot_id
  JOIN appointment_slots target ON target.id=NEW.slot_id
  WHERE a.status='booked'
    AND a.id<>NEW.id
    AND target.starts_at<old.ends_at
    AND target.ends_at>old.starts_at
    AND NOT (target.id=old.id AND target.is_group=1)
)
BEGIN SELECT RAISE(ABORT,'appointment_overlap'); END;

CREATE TRIGGER appointment_capacity_insert
BEFORE INSERT ON appointments
WHEN NEW.status='booked'
BEGIN
  SELECT RAISE(ABORT,'slot_taken')
  WHERE EXISTS(
    SELECT 1 FROM appointment_slots target
    WHERE target.id=NEW.slot_id AND target.is_group=0
      AND EXISTS(
        SELECT 1 FROM appointments a
        WHERE a.slot_id=target.id AND a.status='booked'
      )
  );
  SELECT RAISE(ABORT,'group_full')
  WHERE EXISTS(
    SELECT 1 FROM appointment_slots target
    WHERE target.id=NEW.slot_id AND target.is_group=1
      AND (SELECT COUNT(*) FROM appointments a
        WHERE a.slot_id=target.id AND a.status='booked')>=8
  );
END;

CREATE TRIGGER appointment_capacity_update
BEFORE UPDATE OF slot_id,status ON appointments
WHEN NEW.status='booked'
BEGIN
  SELECT RAISE(ABORT,'slot_taken')
  WHERE EXISTS(
    SELECT 1 FROM appointment_slots target
    WHERE target.id=NEW.slot_id AND target.is_group=0
      AND EXISTS(
        SELECT 1 FROM appointments a
        WHERE a.slot_id=target.id AND a.status='booked' AND a.id<>NEW.id
      )
  );
  SELECT RAISE(ABORT,'group_full')
  WHERE EXISTS(
    SELECT 1 FROM appointment_slots target
    WHERE target.id=NEW.slot_id AND target.is_group=1
      AND (SELECT COUNT(*) FROM appointments a
        WHERE a.slot_id=target.id AND a.status='booked' AND a.id<>NEW.id)>=8
  );
END;

CREATE TRIGGER appointment_fee_consistency_insert
BEFORE INSERT ON appointments
WHEN (NEW.fee_payable_gel IS NULL)<>(NEW.fee_payable_reason IS NULL)
  OR (NEW.fee_payable_reason='late_cancellation' AND NEW.status<>'cancelled')
  OR (NEW.fee_payable_reason='no_show' AND (NEW.no_show_at IS NULL OR NEW.status<>'booked'))
  OR (NEW.no_show_at IS NOT NULL AND NEW.fee_payable_reason<>'no_show')
  OR (NEW.fee_payable_gel IS NOT NULL AND NEW.fee_payable_gel<>(
    SELECT CASE WHEN s.is_group=1 THEN 60 WHEN s.modality='couples' THEN 130 ELSE 75 END
    FROM appointment_slots s WHERE s.id=NEW.slot_id))
BEGIN SELECT RAISE(ABORT,'fee_record_inconsistent'); END;

CREATE TRIGGER appointment_fee_consistency
BEFORE UPDATE OF status,fee_payable_gel,fee_payable_reason,no_show_at ON appointments
WHEN (NEW.fee_payable_gel IS NULL)<>(NEW.fee_payable_reason IS NULL)
  OR (NEW.fee_payable_reason='late_cancellation' AND NEW.status<>'cancelled')
  OR (NEW.fee_payable_reason='no_show' AND (NEW.no_show_at IS NULL OR NEW.status<>'booked'))
  OR (NEW.no_show_at IS NOT NULL AND NEW.fee_payable_reason<>'no_show')
  OR (NEW.fee_payable_gel IS NOT NULL AND NEW.fee_payable_gel<>(
    SELECT CASE WHEN s.is_group=1 THEN 60 WHEN s.modality='couples' THEN 130 ELSE 75 END
    FROM appointment_slots s WHERE s.id=NEW.slot_id))
BEGIN SELECT RAISE(ABORT,'fee_record_inconsistent'); END;

CREATE INDEX appointment_group_slot_status
  ON appointments(slot_id,status);

UPDATE app_metadata SET value='12' WHERE key='schema_version';
