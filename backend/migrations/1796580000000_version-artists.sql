-- Up Migration

ALTER TABLE song_versions ADD COLUMN proposed_artists text[]
  CHECK (proposed_artists IS NULL OR cardinality(proposed_artists) BETWEEN 1 AND 5);

-- Down Migration

ALTER TABLE song_versions DROP COLUMN proposed_artists;
