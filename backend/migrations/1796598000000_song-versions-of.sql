-- Up Migration

-- Uma música da Biblioteca é principal ou versão de outra: a de outro artista, a simplificada ou o
-- riff (BR58, ADR-051). Sem `main_song_id`, é a principal, e assim fica tudo o que já existe. A
-- principal de uma versão nunca é, ela mesma, versão: a aplicação garante, em fila.
ALTER TABLE songs
  ADD COLUMN main_song_id uuid REFERENCES songs (id),
  ADD COLUMN version_kind text
    CONSTRAINT songs_version_kind_check CHECK (version_kind IN ('complete', 'simplified', 'riff')),
  ADD CONSTRAINT songs_version_complete CHECK ((main_song_id IS NULL) = (version_kind IS NULL)),
  ADD CONSTRAINT songs_version_of_another CHECK (main_song_id <> id);

CREATE INDEX songs_main_song ON songs (main_song_id) WHERE main_song_id IS NOT NULL;

-- Down Migration

ALTER TABLE songs DROP COLUMN version_kind, DROP COLUMN main_song_id;
