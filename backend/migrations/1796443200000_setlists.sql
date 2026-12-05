-- Up Migration

-- Um repertório por evento; a versão do rascunho é o ETag usado em If-Match.
CREATE TABLE setlists (
  event_id uuid PRIMARY KEY REFERENCES events (id),
  draft_version integer NOT NULL DEFAULT 1 CHECK (draft_version > 0)
);

-- Ordem pela posição; a mesma música pode se repetir com outra chave de item (RF14).
CREATE TABLE setlist_draft_items (
  event_id uuid NOT NULL REFERENCES setlists (event_id),
  position integer NOT NULL CHECK (position >= 0),
  item_key text NOT NULL CHECK (char_length(item_key) BETWEEN 1 AND 64),
  song_id uuid NOT NULL REFERENCES songs (id),
  song_version_id uuid NOT NULL REFERENCES song_versions (id),
  moment text,
  event_key text NOT NULL,
  PRIMARY KEY (event_id, position),
  UNIQUE (event_id, item_key)
);

-- Revisões publicadas não são alteradas (BR10); a chave torna a publicação idempotente.
CREATE TABLE setlist_revisions (
  id uuid PRIMARY KEY,
  event_id uuid NOT NULL REFERENCES setlists (event_id),
  number integer NOT NULL CHECK (number > 0),
  published_by uuid NOT NULL REFERENCES users (id),
  published_at timestamptz NOT NULL,
  idempotency_key text NOT NULL CHECK (char_length(idempotency_key) BETWEEN 1 AND 100),
  UNIQUE (event_id, number),
  UNIQUE (event_id, idempotency_key)
);

CREATE TABLE setlist_revision_items (
  revision_id uuid NOT NULL REFERENCES setlist_revisions (id),
  position integer NOT NULL CHECK (position >= 0),
  item_key text NOT NULL,
  song_id uuid NOT NULL REFERENCES songs (id),
  song_version_id uuid NOT NULL REFERENCES song_versions (id),
  moment text,
  event_key text NOT NULL,
  PRIMARY KEY (revision_id, position)
);

-- Down Migration

DROP TABLE setlist_revision_items, setlist_revisions, setlist_draft_items, setlists;
