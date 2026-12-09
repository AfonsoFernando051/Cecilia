-- Up Migration

-- Artistas do catálogo (ADR-030): uma música tem de um a cinco, em ordem. `songs.artist`
-- continua sendo o crédito exibido; estas tabelas ligam a música aos artistas.
CREATE TABLE artists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 200 AND name = btrim(name)),
  -- O nome sem caixa, acentos nem espaços repetidos, pela regra `artistKey` do domínio.
  search_key text NOT NULL UNIQUE CHECK (search_key <> '')
);

CREATE TABLE song_artists (
  song_id uuid NOT NULL REFERENCES songs (id) ON DELETE CASCADE,
  artist_id uuid NOT NULL REFERENCES artists (id),
  position smallint NOT NULL CHECK (position BETWEEN 0 AND 4),
  PRIMARY KEY (song_id, artist_id),
  UNIQUE (song_id, position)
);

CREATE INDEX song_artists_artist ON song_artists (artist_id);

-- Povoa a partir do crédito de cada música, separando por "/" e ";". Nomes iguais sem caixa
-- e acentos viram o mesmo artista; a chave cobre as letras acentuadas do português.
CREATE TEMPORARY TABLE credit_parts ON COMMIT DROP AS
SELECT
  song.id AS song_id,
  btrim(regexp_replace(part.name, '\s+', ' ', 'g')) AS name,
  regexp_replace(
    translate(lower(btrim(part.name)), 'áàâãäéèêëíìîïóòôõöúùûüçñ', 'aaaaaeeeeiiiiooooouuuucn'),
    '\s+', ' ', 'g'
  ) AS search_key,
  part.ord
FROM songs song
CROSS JOIN LATERAL regexp_split_to_table(song.artist, '[/;]') WITH ORDINALITY AS part(name, ord)
WHERE btrim(part.name) <> '';

INSERT INTO artists (name, search_key)
SELECT DISTINCT ON (search_key) name, search_key FROM credit_parts
-- Entre as grafias do mesmo nome, a que tem maiúsculas e minúsculas e acentos.
ORDER BY search_key, (name = upper(name)), (name = lower(name)), (name ~ '^[ -~]*$'), song_id, ord;

INSERT INTO song_artists (song_id, artist_id, position)
SELECT song_id, artist_id, position
FROM (
  SELECT
    first_use.song_id,
    artist.id AS artist_id,
    row_number() OVER (PARTITION BY first_use.song_id ORDER BY first_use.ord) - 1 AS position
  FROM (
    SELECT DISTINCT ON (song_id, search_key) song_id, search_key, ord
    FROM credit_parts ORDER BY song_id, search_key, ord
  ) first_use
  JOIN artists artist ON artist.search_key = first_use.search_key
) numbered
WHERE position < 5;

-- Down Migration

DROP TABLE song_artists;
DROP TABLE artists;
