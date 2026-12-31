-- Up Migration

-- Gêneros da música de Resenha/Fraternidade (BR83), como rock e sertanejo. Só ela os tem, como só a
-- música da missa tem momento (BR23). As músicas que já existem começam sem gênero.
ALTER TABLE songs
  ADD COLUMN genres text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT songs_genres_check CHECK (
    genres <@ ARRAY['mpb', 'rock', 'pop', 'sertanejo', 'reggae', 'samba', 'forro', 'axe', 'rap']
  ),
  ADD CONSTRAINT songs_genres_fellowship_only_check CHECK (
    cardinality(genres) = 0 OR 'fellowship' = ANY (themes)
  );

-- Os propostos com uma versão (BR21). Nulo também nas propostas anteriores aos gêneros: aprovadas,
-- elas não mudam os da música.
ALTER TABLE song_versions
  ADD COLUMN proposed_genres text[],
  ADD CONSTRAINT song_versions_proposed_genres_check CHECK (
    proposed_genres <@ ARRAY['mpb', 'rock', 'pop', 'sertanejo', 'reggae', 'samba', 'forro', 'axe',
                             'rap']
  ),
  ADD CONSTRAINT song_versions_proposed_genres_fellowship_only_check CHECK (
    proposed_genres IS NULL
    OR (proposed_themes IS NOT NULL
        AND (cardinality(proposed_genres) = 0 OR 'fellowship' = ANY (proposed_themes)))
  );

-- Down Migration

ALTER TABLE song_versions DROP COLUMN proposed_genres;
ALTER TABLE songs DROP COLUMN genres;
