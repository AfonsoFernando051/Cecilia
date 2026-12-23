import { fail, ok, type Result } from '../shared/result';

export interface Invitation {
  readonly id: string;
  readonly ministryId: string;
  readonly roleId: string;
  /** `accepted` só existe nos convites antigos, de quando cada um servia uma vez. */
  readonly status: 'pending' | 'accepted' | 'revoked';
  readonly createdAt: string;
  /** `null` no link de grupo, que vale até ser revogado (BR13). */
  readonly expiresAt: string | null;
}

export type InvitationStatus = 'valid' | 'expired' | 'revoked' | 'used';

/** Por que um convite não deixa entrar; `left` é de quem saiu depois de ele ser criado. */
export type InvitationRefusal = Exclude<InvitationStatus, 'valid'> | 'left';

const instant = (iso: string): number => new Date(iso).getTime();

export function invitationStatus(invitation: Invitation, now: Date): InvitationStatus {
  if (invitation.status === 'accepted') return 'used';
  if (invitation.status === 'revoked') return 'revoked';
  if (invitation.expiresAt === null) return 'valid';
  return now.getTime() >= instant(invitation.expiresAt) ? 'expired' : 'valid';
}

/** Algum link ainda deixa entrar: remover alguém não o encerra (BR13). */
export const hasValidInvitation = (invitations: readonly Invitation[], now: Date): boolean =>
  invitations.some((invitation) => invitationStatus(invitation, now) === 'valid');

/**
 * O mesmo link serve para quantas pessoas o abrirem (BR13). Quem foi removido não volta com um
 * link que já tinha: precisa de um criado depois da saída.
 */
export function acceptInvitation(
  invitation: Invitation,
  { now, leftAt }: { readonly now: Date; readonly leftAt: string | null },
): Result<Invitation, InvitationRefusal> {
  const status = invitationStatus(invitation, now);
  if (status !== 'valid') return fail(status);
  if (leftAt !== null && instant(leftAt) >= instant(invitation.createdAt)) return fail('left');
  return ok(invitation);
}

export function revokeInvitation(invitation: Invitation): Result<Invitation, 'used' | 'revoked'> {
  if (invitation.status === 'accepted') return fail('used');
  if (invitation.status === 'revoked') return fail('revoked');
  return ok({ ...invitation, status: 'revoked' });
}
