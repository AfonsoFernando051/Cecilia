-- Up Migration

-- Busca por trecho em título e artista (ADR-002). A extensão pertence ao banco, não ao schema.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

CREATE TABLE songs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  artist text NOT NULL CHECK (char_length(trim(artist)) BETWEEN 1 AND 200),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('published', 'pending', 'rejected', 'removed')),
  submitted_by uuid REFERENCES users (id),
  moments text[] NOT NULL DEFAULT '{}' CHECK (
    moments <@ ARRAY['entrance', 'penitential', 'gloria', 'psalm', 'gospel_acclamation',
                     'offertory', 'holy', 'lamb_of_god', 'communion', 'thanksgiving', 'final']
  ),
  seasons text[] NOT NULL DEFAULT '{}' CHECK (
    seasons <@ ARRAY['advent', 'christmas', 'ordinary', 'lent', 'triduum', 'easter']
  ),
  celebrations text[] NOT NULL DEFAULT '{}',
  -- Título e artista sem caixa nem acentos, calculado pela regra do domínio.
  search_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX songs_published_search ON songs USING gin (search_text public.gin_trgm_ops)
  WHERE status = 'published';

-- Conteúdo de uma versão não é atualizado: mudança vira outra versão (BR06).
CREATE TABLE song_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  song_id uuid NOT NULL REFERENCES songs (id),
  revision integer NOT NULL CHECK (revision > 0),
  chordpro text NOT NULL CHECK (char_length(chordpro) BETWEEN 1 AND 20000),
  original_key text NOT NULL CHECK (char_length(original_key) BETWEEN 1 AND 8),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('published', 'pending', 'rejected')),
  rejection_reason text,
  created_by uuid REFERENCES users (id),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (song_id, revision),
  CHECK ((status = 'rejected') = (rejection_reason IS NOT NULL))
);

-- Uma proposta em moderação por vez em cada música.
CREATE UNIQUE INDEX song_versions_one_pending ON song_versions (song_id) WHERE status = 'pending';

CREATE TABLE song_reports (
  id uuid PRIMARY KEY,
  song_id uuid NOT NULL REFERENCES songs (id),
  reporter_id uuid NOT NULL REFERENCES users (id),
  reason text NOT NULL CHECK (char_length(trim(reason)) BETWEEN 1 AND 500),
  status text NOT NULL CHECK (status IN ('open', 'dismissed', 'upheld')),
  created_at timestamptz NOT NULL
);

-- Uma denúncia aberta por pessoa e música (RF09).
CREATE UNIQUE INDEX song_reports_one_open ON song_reports (song_id, reporter_id)
  WHERE status = 'open';

-- Down Migration

DROP TABLE song_reports, song_versions, songs;
