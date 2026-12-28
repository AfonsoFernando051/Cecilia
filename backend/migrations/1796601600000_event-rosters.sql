-- Up Migration

-- Quem toca e canta em cada data do evento, e se cada pessoa vai (BR59, ADR-054).
CREATE TABLE roster_entries (
  event_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES users (id),
  -- Códigos da lista do domínio; os nomes criados ficam à parte, como foram escritos.
  functions text[] NOT NULL,
  custom_functions text[] NOT NULL,
  answer text NOT NULL DEFAULT 'pending' CHECK (answer IN ('pending', 'going', 'not_going')),
  -- Pode falar da vida da pessoa: só ela e quem monta a escala leem. Nunca vai para logs ou avisos.
  reason text CHECK (char_length(reason) BETWEEN 1 AND 200),
  -- NULL quando a conta de quem montou foi excluída.
  assigned_by uuid REFERENCES users (id),
  assigned_at timestamptz NOT NULL DEFAULT now(),
  answered_at timestamptz,
  PRIMARY KEY (event_id, user_id),
  CONSTRAINT roster_entries_some_function CHECK (cardinality(functions) + cardinality(custom_functions) > 0),
  CONSTRAINT roster_entries_answered CHECK ((answer = 'pending') = (answered_at IS NULL)),
  CONSTRAINT roster_entries_reason_of_refusal CHECK (reason IS NULL OR answer = 'not_going')
);

CREATE INDEX roster_entries_by_user ON roster_entries (user_id);
CREATE INDEX roster_entries_by_assigner ON roster_entries (assigned_by);

ALTER TABLE notification_deliveries
  DROP CONSTRAINT notification_deliveries_kind_check,
  ADD CONSTRAINT notification_deliveries_kind_check
    CHECK (kind IN ('setlist', 'start', 'roster-assigned', 'roster-reminder', 'roster-declined'));

ALTER TABLE notification_preferences ADD COLUMN roster_enabled boolean NOT NULL DEFAULT true;

-- Down Migration

ALTER TABLE notification_preferences DROP COLUMN roster_enabled;

DELETE FROM notification_deliveries WHERE kind NOT IN ('setlist', 'start');
ALTER TABLE notification_deliveries
  DROP CONSTRAINT notification_deliveries_kind_check,
  ADD CONSTRAINT notification_deliveries_kind_check CHECK (kind IN ('setlist', 'start'));

DROP TABLE roster_entries;
