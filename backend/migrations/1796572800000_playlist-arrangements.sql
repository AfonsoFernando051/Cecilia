-- Up Migration

ALTER TABLE playlist_songs
  ADD COLUMN sound_key text CHECK (sound_key ~ '^[A-G][#b]?m?$'),
  ADD COLUMN capo smallint CHECK (capo BETWEEN 0 AND 12),
  ADD CONSTRAINT complete_arrangement CHECK ((sound_key IS NULL) = (capo IS NULL));

-- Down Migration

ALTER TABLE playlist_songs DROP CONSTRAINT complete_arrangement, DROP COLUMN capo, DROP COLUMN sound_key;
