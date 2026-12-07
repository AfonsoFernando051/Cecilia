-- Up Migration

-- Remove a comunidade, fora do produto desde a ADR-010 (DEM-032). A aprovação foi exportar os
-- valores antigos uma vez e depois remover: com algum valor ainda gravado, a migração para.
-- Como exportar: backend/README.md.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM ministries WHERE community <> '') THEN
    RAISE EXCEPTION 'DEM-032: export ministries.community and empty the column before migrating';
  END IF;
END
$$;

ALTER TABLE ministries DROP COLUMN community;

-- Down Migration

ALTER TABLE ministries
  ADD COLUMN community text NOT NULL DEFAULT '' CHECK (char_length(community) <= 160);
