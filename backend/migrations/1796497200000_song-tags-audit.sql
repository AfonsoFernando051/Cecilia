-- Up Migration

-- Corrigir momentos e tempos de uma música fica registrado (BR21, RF25).
ALTER TABLE audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE audit_events ADD CONSTRAINT audit_events_action_check CHECK (
  action IN ('version-approved', 'version-rejected', 'song-taken-down', 'reports-dismissed',
             'links-changed', 'tags-changed')
);

-- Down Migration

DELETE FROM audit_events WHERE action = 'tags-changed';
ALTER TABLE audit_events DROP CONSTRAINT audit_events_action_check;
ALTER TABLE audit_events ADD CONSTRAINT audit_events_action_check CHECK (
  action IN ('version-approved', 'version-rejected', 'song-taken-down', 'reports-dismissed',
             'links-changed')
);
