-- Up Migration

-- Categorias de uma música para além da missa, como as dos retiros (ADR-030).
ALTER TABLE songs
  ADD COLUMN themes text[] NOT NULL DEFAULT '{}' CHECK (
    themes <@ ARRAY['animation', 'adoration', 'moments', 'holy_spirit', 'our_lady']
  );

CREATE INDEX songs_themes_idx ON songs USING gin (themes);

-- Down Migration

DROP INDEX songs_themes_idx;
ALTER TABLE songs DROP COLUMN themes;
