-- Up Migration

-- Links do YouTube e do Spotify propostos junto com uma nova versão (BR19, ADR-034).
-- Ficam na versão, que é imutável, e só passam para a música quando a moderação aprova.
ALTER TABLE song_versions
  ADD COLUMN proposed_youtube_url text CHECK (char_length(proposed_youtube_url) BETWEEN 1 AND 500),
  ADD COLUMN proposed_spotify_url text CHECK (char_length(proposed_spotify_url) BETWEEN 1 AND 500);

-- Down Migration

ALTER TABLE song_versions DROP COLUMN proposed_youtube_url, DROP COLUMN proposed_spotify_url;
