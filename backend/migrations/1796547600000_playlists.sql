-- Up Migration

-- Playlists pessoais (BR33, ADR-037): da conta, não do ministério. Cada mudança de nome ou de
-- músicas sobe `revision`, que o app usa para conferir a cópia do aparelho.
CREATE TABLE playlists (
  id uuid PRIMARY KEY,
  owner_id uuid NOT NULL REFERENCES users (id),
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 80),
  revision integer NOT NULL DEFAULT 1 CHECK (revision >= 1),
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);

CREATE INDEX playlists_of_owner ON playlists (owner_id, updated_at DESC);

-- A música não se repete na playlist e a ordem é a posição.
CREATE TABLE playlist_songs (
  playlist_id uuid NOT NULL REFERENCES playlists (id) ON DELETE CASCADE,
  song_id uuid NOT NULL REFERENCES songs (id),
  position integer NOT NULL CHECK (position BETWEEN 0 AND 199),
  PRIMARY KEY (playlist_id, song_id),
  UNIQUE (playlist_id, position)
);

-- Down Migration

DROP TABLE playlist_songs;
DROP TABLE playlists;
