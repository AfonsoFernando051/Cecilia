-- Up Migration

-- O registro da autorização de uso acabou: toda música da biblioteca tem exibição,
-- transposição, cópia offline e PDF (BR05, ADR-036). Os registros gravados são descartados.
DROP TABLE rights_records;

-- Down Migration

-- Recria a estrutura vazia; os registros descartados não voltam.
CREATE TABLE rights_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_id uuid NOT NULL UNIQUE REFERENCES song_versions (id),
  evidence_ref text NOT NULL CHECK (char_length(trim(evidence_ref)) BETWEEN 1 AND 1000),
  offline_allowed boolean NOT NULL,
  recorded_by uuid NOT NULL REFERENCES users (id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  grantor text,
  attribution text,
  territory text[],
  expires_on date,
  transposition_allowed boolean NOT NULL DEFAULT false,
  pdf_export_allowed boolean NOT NULL DEFAULT false,
  CONSTRAINT rights_complete CHECK (
    coalesce(char_length(trim(grantor)), 0) > 0
    AND coalesce(char_length(trim(attribution)), 0) > 0
    AND coalesce(cardinality(territory), 0) > 0
  ) NOT VALID
);
