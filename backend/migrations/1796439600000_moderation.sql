-- Up Migration

-- Evidência da autorização de cada versão aprovada; não é exposta ao público (BR05).
-- Escopo, território e validade aguardam a política de licenças (DEM-004).
CREATE TABLE rights_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL UNIQUE REFERENCES song_versions (id),
  evidence_ref text NOT NULL CHECK (char_length(trim(evidence_ref)) BETWEEN 1 AND 1000),
  offline_allowed boolean NOT NULL,
  recorded_by uuid NOT NULL REFERENCES users (id),
  recorded_at timestamptz NOT NULL DEFAULT now()
);

-- Cada decisão de moderação, com quem decidiu (RF25).
CREATE TABLE audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL REFERENCES users (id),
  action text NOT NULL CHECK (
    action IN ('version-approved', 'version-rejected', 'song-taken-down', 'reports-dismissed')
  ),
  song_id uuid NOT NULL REFERENCES songs (id),
  version_id uuid REFERENCES song_versions (id),
  note text NOT NULL CHECK (char_length(trim(note)) BETWEEN 1 AND 1000),
  occurred_at timestamptz NOT NULL DEFAULT clock_timestamp()
);

CREATE INDEX audit_events_recent ON audit_events (occurred_at DESC);

-- Down Migration

DROP TABLE audit_events, rights_records;
