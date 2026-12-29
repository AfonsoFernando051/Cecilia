-- Up Migration

-- O casamento (BR63) é um evento de um dia, sem data nem horário de término, com momentos de nome
-- livre como os do retiro.
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat', 'praise-adoration', 'fellowship', 'novena', 'wedding'));

-- Down Migration

-- O retorno falha se houver eventos de casamento e preserva os dados.
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat', 'praise-adoration', 'fellowship', 'novena'));
