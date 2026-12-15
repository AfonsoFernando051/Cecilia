-- Up Migration

-- A novena (BR41) é um evento de um dia com lista livre, como o louvor e adoração: sem data nem
-- horário de término, que são só do retiro. Os nove dias são datas do mesmo evento (BR39).
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat', 'praise-adoration', 'fellowship', 'novena'));

-- Down Migration

-- O retorno falha se houver eventos de novena e preserva os dados.
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat', 'praise-adoration', 'fellowship'));
