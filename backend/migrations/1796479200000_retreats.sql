-- Up Migration

-- Retiro (ADR-025): vários dias e momentos com nome livre.
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check
  CHECK (type IN ('mass', 'rehearsal', 'retreat'));

-- Último dia no fuso do local; só o retiro tem.
ALTER TABLE events ADD COLUMN end_date date;
ALTER TABLE events ADD CONSTRAINT events_end_date_of_retreats
  CHECK ((type = 'retreat') = (end_date IS NOT NULL));

ALTER TABLE setlist_draft_items ADD COLUMN moment_name text
  CHECK (char_length(moment_name) BETWEEN 1 AND 60);
ALTER TABLE setlist_revision_items ADD COLUMN moment_name text
  CHECK (char_length(moment_name) BETWEEN 1 AND 60);

-- Down Migration

-- Falha enquanto houver retiro gravado: o retorno não apaga dados.
ALTER TABLE setlist_revision_items DROP COLUMN moment_name;
ALTER TABLE setlist_draft_items DROP COLUMN moment_name;
ALTER TABLE events DROP CONSTRAINT events_end_date_of_retreats;
ALTER TABLE events DROP CONSTRAINT events_type_check;
ALTER TABLE events ADD CONSTRAINT events_type_check CHECK (type IN ('mass', 'rehearsal'));
ALTER TABLE events DROP COLUMN end_date;
