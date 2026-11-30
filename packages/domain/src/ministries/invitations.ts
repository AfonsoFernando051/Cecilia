import { fail, ok, type Result } from '../shared/result';

export interface Invitation {
  readonly id: string;
  readonly ministryId: string;
  readonly roleId: string;
  readonly status: 'pending' | 'accepted' | 'revoked';
  readonly expiresAt: string;
}

export type InvitationStatus = 'valid' | 'expired' | 'revoked' | 'used';

type InvitationError = Exclude<InvitationStatus, 'valid'>;

export function invitationStatus(invitation: Invitation, now: Date): InvitationStatus {
  if (invitation.status === 'accepted') return 'used';
  if (invitation.status === 'revoked') return 'revoked';
  return now.getTime() >= new Date(invitation.expiresAt).getTime() ? 'expired' : 'valid';
}

/** Convite de uso único (BR13). */
export function acceptInvitation(
  invitation: Invitation,
  now: Date,
): Result<Invitation, InvitationError> {
  const status = invitationStatus(invitation, now);
  if (status !== 'valid') return fail(status);
  return ok({ ...invitation, status: 'accepted' });
}

export function revokeInvitation(invitation: Invitation): Result<Invitation, 'used' | 'revoked'> {
  if (invitation.status === 'accepted') return fail('used');
  if (invitation.status === 'revoked') return fail('revoked');
  return ok({ ...invitation, status: 'revoked' });
}
