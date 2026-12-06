-- Up Migration

-- Chave de comparação de locais: sem caixa, acentos ou espaços repetidos. É a mesma regra de
-- `locationKey` no domínio, conferida por teste.
CREATE FUNCTION location_key(name text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE AS $$
  SELECT btrim(regexp_replace(
    lower(regexp_replace(normalize(name, NFD), U&'[\0300-\036F]', '', 'g')),
    -- Os mesmos espaços do `\s` do JavaScript, inclusive o não separável de texto colado.
    U&'[\0009-\000D\0020\00A0\1680\2000-\200A\2028\2029\202F\205F\3000\FEFF]+', ' ', 'g'))
$$;

-- Cadastro reutilizável para preencher o "Local" de um evento (ADR-011). Pertence a um
-- ministério e não é uma unidade de organização.
CREATE TABLE locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ministry_id uuid NOT NULL REFERENCES ministries (id),
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 200),
  search_key text NOT NULL GENERATED ALWAYS AS (location_key(name)) STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (ministry_id, id),
  -- Impede duplicatas mesmo em gravações simultâneas.
  UNIQUE (ministry_id, search_key)
);

-- O texto exibido continua em `events.location`. A coluna nova é opcional para que uma versão
-- anterior do backend ainda consiga gravar eventos.
ALTER TABLE events ADD COLUMN location_id uuid;
ALTER TABLE events
  ADD FOREIGN KEY (ministry_id, location_id) REFERENCES locations (ministry_id, id);
CREATE INDEX events_by_location ON events (location_id);

-- Eventos anteriores: um local por nome em cada ministério, com a grafia mais antiga.
INSERT INTO locations (ministry_id, name)
SELECT DISTINCT ON (ministry_id, location_key(location)) ministry_id, location
FROM events
ORDER BY ministry_id, location_key(location), created_at, id;

UPDATE events SET location_id = locations.id
FROM locations
WHERE locations.ministry_id = events.ministry_id
  AND locations.search_key = location_key(events.location);

-- Down Migration

ALTER TABLE events DROP COLUMN location_id;
DROP TABLE locations;
DROP FUNCTION location_key(text);
