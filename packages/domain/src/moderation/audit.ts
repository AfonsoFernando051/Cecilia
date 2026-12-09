/** Decisões de moderação que ficam registradas (RF25). */
export type AuditAction =
  | 'version-approved'
  | 'version-rejected'
  | 'song-taken-down'
  | 'reports-dismissed'
  | 'links-changed'
  | 'tags-changed';
