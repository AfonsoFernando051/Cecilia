-- Up Migration

-- Gravação para ensaiar cada item (ADR-026). O formato é conferido pela API; o limite, aqui.
ALTER TABLE setlist_draft_items ADD COLUMN reference_url text
  CHECK (char_length(reference_url) BETWEEN 1 AND 500);
ALTER TABLE setlist_revision_items ADD COLUMN reference_url text
  CHECK (char_length(reference_url) BETWEEN 1 AND 500);

-- Down Migration

ALTER TABLE setlist_revision_items DROP COLUMN reference_url;
ALTER TABLE setlist_draft_items DROP COLUMN reference_url;
