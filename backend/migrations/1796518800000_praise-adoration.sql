-- Up Migration

ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat', 'praise-adoration'));

-- Down Migration

-- O retorno falha se houver eventos de louvor/adoração e preserva os dados.
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat'));
