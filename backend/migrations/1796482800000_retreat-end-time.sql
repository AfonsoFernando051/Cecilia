-- Up Migration

-- Horário do término no último dia, no fuso do local (ADR-025). Retiros já gravados ficam sem.
ALTER TABLE events ADD COLUMN end_time time(0);
ALTER TABLE events ADD CONSTRAINT events_end_time_of_retreats
  CHECK (end_time IS NULL OR type = 'retreat');

-- Down Migration

ALTER TABLE events DROP CONSTRAINT events_end_time_of_retreats;
ALTER TABLE events DROP COLUMN end_time;
