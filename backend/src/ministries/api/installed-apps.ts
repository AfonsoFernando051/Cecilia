import { NO_DEADLINE, type MinistryDetail } from '@missa/api-client';
import type { Invitation } from '@missa/domain';

/** Os apps já instalados exigem uma data em `expiresAt`, também no link que não vence (ADR-047). */
export const datedInvitation = <T extends Invitation>(
  invitation: T,
): T & { expiresAt: string } => ({
  ...invitation,
  expiresAt: invitation.expiresAt ?? NO_DEADLINE,
});

export const datedDetail = (detail: MinistryDetail): MinistryDetail => ({
  ...detail,
  invitations: detail.invitations.map(datedInvitation),
});
