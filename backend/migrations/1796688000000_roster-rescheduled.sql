-- Up Migration

-- Quando a data mudou e a resposta foi pedida de novo (BR59); NULL se nunca. Se a mudança pegou
-- várias datas, só a primeira de cada pessoa leva o aviso (BR60).
ALTER TABLE roster_entries
  ADD COLUMN rescheduled_at timestamptz,
  ADD COLUMN announces_reschedule boolean NOT NULL DEFAULT false;

ALTER TABLE notification_deliveries
  DROP CONSTRAINT notification_deliveries_kind_check,
  ADD CONSTRAINT notification_deliveries_kind_check CHECK (
    kind IN (
      'setlist', 'start', 'roster-assigned', 'roster-rescheduled', 'roster-reminder', 'roster-declined'
    )
  );

-- Down Migration

DELETE FROM notification_deliveries WHERE kind = 'roster-rescheduled';
ALTER TABLE notification_deliveries
  DROP CONSTRAINT notification_deliveries_kind_check,
  ADD CONSTRAINT notification_deliveries_kind_check
    CHECK (kind IN ('setlist', 'start', 'roster-assigned', 'roster-reminder', 'roster-declined'));

ALTER TABLE roster_entries DROP COLUMN announces_reschedule, DROP COLUMN rescheduled_at;
