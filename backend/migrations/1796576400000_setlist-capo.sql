-- Up Migration

ALTER TABLE setlist_draft_items ADD COLUMN capo smallint NOT NULL DEFAULT 0 CHECK (capo BETWEEN 0 AND 12);
ALTER TABLE setlist_revision_items ADD COLUMN capo smallint NOT NULL DEFAULT 0 CHECK (capo BETWEEN 0 AND 12);

-- Down Migration

ALTER TABLE setlist_revision_items DROP COLUMN capo;
ALTER TABLE setlist_draft_items DROP COLUMN capo;
