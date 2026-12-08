import { memberCan } from '@missa/domain';
import type { Capability, Member, MembershipState, Ministry } from '@missa/domain';
import { ApplicationError } from '../../kernel/application/errors';

export const activeMember = (state: MembershipState, userId: string): Member | undefined =>
  state.members.find((member) => member.userId === userId && member.status === 'active');

/** Autorização por recurso, negando por padrão (RNF01, BR03). */
export function requireActiveMember(state: MembershipState, userId: string): void {
  if (!activeMember(state, userId)) throw new ApplicationError('forbidden');
}

export function requireCapability(
  state: MembershipState,
  userId: string,
  capability: Capability,
): void {
  if (!memberCan(activeMember(state, userId), state.roles, capability)) {
    throw new ApplicationError('forbidden');
  }
}

/** Num espaço pessoal ninguém entra, sai ou muda de permissão (ADR-028). */
export function requireGroup(ministry: Ministry): void {
  if (ministry.kind === 'personal') throw new ApplicationError('conflict', 'personal_space');
}
