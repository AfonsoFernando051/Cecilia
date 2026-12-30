-- Up Migration

-- Orientações da equipe por música (BR71, ADR-058): no item, para saírem com a revisão publicada.
ALTER TABLE setlist_draft_items
  ADD COLUMN notes jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(notes) = 'array');
ALTER TABLE setlist_revision_items
  ADD COLUMN notes jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(notes) = 'array');

-- Lembrete particular de cada pessoa numa música (BR72). Só ela lê: nunca vai para logs.
CREATE TABLE song_notes (
  user_id uuid NOT NULL REFERENCES users (id),
  song_id uuid NOT NULL REFERENCES songs (id),
  text text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 500),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, song_id)
);

-- Down Migration

DROP TABLE song_notes;
ALTER TABLE setlist_revision_items DROP COLUMN notes;
ALTER TABLE setlist_draft_items DROP COLUMN notes;
