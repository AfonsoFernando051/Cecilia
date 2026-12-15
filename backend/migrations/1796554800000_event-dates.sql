-- Up Migration

-- O mesmo evento em várias datas (BR39, ADR-040): cada data é uma linha, e as outras apontam para
-- a primeira, que guarda o repertório de todas. Nulo no evento de uma data só e na primeira.
ALTER TABLE events ADD COLUMN series_id uuid;
ALTER TABLE events ADD CONSTRAINT events_series_not_itself_check CHECK (series_id <> id);

-- Quem lê e edita o repertório é quem participa do ministério, e o tipo define os momentos dele:
-- o banco impede que as datas de um evento fiquem em ministérios ou tipos diferentes.
ALTER TABLE events ADD CONSTRAINT events_series_key UNIQUE (id, ministry_id, type);
ALTER TABLE events ADD CONSTRAINT events_series_fkey
  FOREIGN KEY (series_id, ministry_id, type) REFERENCES events (id, ministry_id, type);
CREATE INDEX events_by_series ON events (series_id) WHERE series_id IS NOT NULL;

-- Down Migration

-- O retorno para enquanto houver evento com mais de uma data: separadas, só a primeira ficaria com
-- o repertório.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM events WHERE series_id IS NOT NULL) THEN
    RAISE EXCEPTION 'DEM-066: events with several dates would lose their setlist';
  END IF;
END
$$;

ALTER TABLE events DROP COLUMN series_id;
ALTER TABLE events DROP CONSTRAINT events_series_key;
