/** Papéis globais da plataforma, separados dos papéis de ministério (BR02, BR24). */
export const PLATFORM_ROLES = ['admin', 'moderator'] as const;

export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export interface PlatformRoleChange {
  readonly userId: string;
  readonly role: PlatformRole;
  readonly granted: boolean;
}

/** BR24: a plataforma nunca fica sem quem administre os papéis. */
export const leavesPlatformWithoutAdmin = (
  adminIds: readonly string[],
  { userId, role, granted }: PlatformRoleChange,
): boolean => role === 'admin' && !granted && adminIds.every((id) => id === userId);
