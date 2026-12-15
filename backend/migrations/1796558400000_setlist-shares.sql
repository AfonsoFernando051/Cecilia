-- Up Migration

-- Links do repertório publicado de um evento (BR40, ADR-041). Qualquer conta com o código abre
-- a última revisão publicada. Como nos convites (BR13), o banco guarda só o hash do código.
-- `ministry_id` é o ministério que compartilhou: se o evento muda de ministério, o link para.
CREATE TABLE setlist_shares (
  id uuid PRIMARY KEY,
  event_id uuid NOT NULL REFERENCES events (id) ON DELETE CASCADE,
  ministry_id uuid NOT NULL REFERENCES ministries (id) ON DELETE CASCADE,
  code_hash text NOT NULL UNIQUE CHECK (code_hash ~ '^[0-9a-f]{64}$'),
  created_by uuid REFERENCES users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL
);

CREATE INDEX setlist_shares_of_event ON setlist_shares (event_id, created_at);

-- Down Migration

DROP TABLE setlist_shares;
