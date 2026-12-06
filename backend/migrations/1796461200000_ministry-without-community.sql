-- Up Migration

-- O ministério é a única unidade de organização (ADR-010): a API não lê nem grava mais a
-- comunidade. A coluna ganha um padrão para os novos registros e os valores antigos ficam
-- guardados; removê-la descarta dados e é assunto de uma migração posterior (DEM-032).
ALTER TABLE ministries ALTER COLUMN community SET DEFAULT '';

-- Down Migration

ALTER TABLE ministries ALTER COLUMN community DROP DEFAULT;
