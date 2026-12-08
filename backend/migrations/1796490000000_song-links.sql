-- Up Migration

-- Onde ouvir passa a ser da música, não de cada item do repertório (BR19, ADR-026). O formato
-- é conferido pela aplicação; o banco só limita o tamanho.
ALTER TABLE songs
  ADD COLUMN youtube_url text CHECK (char_length(youtube_url) BETWEEN 1 AND 500),
  ADD COLUMN spotify_url text CHECK (char_length(spotify_url) BETWEEN 1 AND 500);

-- Os links por item não saíram do ambiente de desenvolvimento e não passaram pela moderação:
-- são descartados, sem virar link público de música.
ALTER TABLE setlist_draft_items DROP COLUMN reference_url;
ALTER TABLE setlist_revision_items DROP COLUMN reference_url;

-- Trocar os links de uma música fica registrado (RF25).
ALTER TABLE audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE audit_events ADD CONSTRAINT audit_events_action_check CHECK (
  action IN ('version-approved', 'version-rejected', 'song-taken-down', 'reports-dismissed',
             'links-changed')
);

-- Down Migration

DELETE FROM audit_events WHERE action = 'links-changed';
ALTER TABLE audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE audit_events ADD CONSTRAINT audit_events_action_check CHECK (
  action IN ('version-approved', 'version-rejected', 'song-taken-down', 'reports-dismissed')
);
ALTER TABLE setlist_draft_items
  ADD COLUMN reference_url text CHECK (char_length(reference_url) BETWEEN 1 AND 500);
ALTER TABLE setlist_revision_items
  ADD COLUMN reference_url text CHECK (char_length(reference_url) BETWEEN 1 AND 500);
ALTER TABLE songs DROP COLUMN youtube_url, DROP COLUMN spotify_url;
