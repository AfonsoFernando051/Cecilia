-- Up Migration

-- Os momentos de nome livre do rascunho, na ordem, com os que ainda não têm música (BR73, ADR-058).
-- Os rascunhos já gravados não precisam de preenchimento: o momento com música é lido dos itens.
ALTER TABLE setlists ADD COLUMN draft_moments text[] NOT NULL DEFAULT '{}'
  CHECK (cardinality(draft_moments) <= 200 AND array_position(draft_moments, NULL) IS NULL);

-- Down Migration

-- O retorno perde os momentos sem música; os demais seguem nos itens.
ALTER TABLE setlists DROP COLUMN draft_moments;
