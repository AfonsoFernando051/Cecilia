-- Up Migration

-- O registro completo da autorização de uso de cada versão publicada (ADR-014, DEM-004).
-- A exibição é a base da publicação; a cópia offline já tinha a coluna `offline_allowed`.
-- Os campos novos ficam vazios nos registros anteriores, que continuam valendo como eram:
-- exibição e cópia offline, sem transposição nem PDF.
ALTER TABLE rights_records
  ADD COLUMN grantor text,
  ADD COLUMN attribution text,
  -- 'world' sozinho, ou códigos de país ISO 3166-1 de duas letras.
  ADD COLUMN territory text[],
  -- Último dia de validade; vazio quando a autorização não tem prazo.
  ADD COLUMN expires_on date,
  ADD COLUMN transposition_allowed boolean NOT NULL DEFAULT false,
  ADD COLUMN pdf_export_allowed boolean NOT NULL DEFAULT false;

-- Todo registro novo precisa estar completo. `NOT VALID` não confere os que já existem.
ALTER TABLE rights_records ADD CONSTRAINT rights_complete CHECK (
  coalesce(char_length(trim(grantor)), 0) > 0
  AND coalesce(char_length(trim(attribution)), 0) > 0
  AND coalesce(cardinality(territory), 0) > 0
) NOT VALID;

-- Down Migration

ALTER TABLE rights_records DROP CONSTRAINT rights_complete;
ALTER TABLE rights_records
  DROP COLUMN pdf_export_allowed,
  DROP COLUMN transposition_allowed,
  DROP COLUMN expires_on,
  DROP COLUMN territory,
  DROP COLUMN attribution,
  DROP COLUMN grantor;
