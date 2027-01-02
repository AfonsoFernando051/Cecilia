/** Decisões de moderação que ficam registradas (RF25). */
export type AuditAction =
  | 'version-approved'
  | 'version-rejected'
  | 'song-taken-down'
  | 'reports-dismissed'
  | 'links-changed'
  | 'tags-changed';

/**
 * Decisões sobre templates de momentos (BR78). Ficam à parte: um app anterior recusa a fila das
 * músicas inteira se encontrar uma ação que não conhece.
 */
export type TemplateAuditAction = 'template-approved' | 'template-rejected' | 'template-taken-down';
