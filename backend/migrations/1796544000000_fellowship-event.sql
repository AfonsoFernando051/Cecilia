-- Up Migration

-- O evento de Resenha/Fraternidade (BR30) é de um dia, como o louvor e adoração: sem data nem
-- horário de término, que são só do retiro.
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat', 'praise-adoration', 'fellowship'));

-- Down Migration

-- O retorno falha se houver eventos de resenha/fraternidade e preserva os dados.
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat', 'praise-adoration'));
