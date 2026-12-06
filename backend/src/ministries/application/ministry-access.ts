import { CAPABILITIES, memberCan } from '@missa/domain';
import type { Capability, MembershipState } from '@missa/domain';
import { requireFound } from '../../kernel/application/errors';
import { activeMember, requireActiveMember, requireCapability } from './access';
import type { MembershipRepository } from './ports';

/**
 * Autorização por ministério para os outros módulos. Ministério inexistente responde 404;
 * conta sem associação ativa ou sem a capacidade, 403 (RNF01, BR03).
 */
export class MinistryAccess {
  constructor(private readonly memberships: MembershipRepository) {}

  async requireMember(userId: string, ministryId: string): Promise<void> {
    requireActiveMember(await this.membershipOf(ministryId), userId);
  }

  async requireCapability(
    userId: string,
    ministryId: string,
    capability: Capability,
  ): Promise<void> {
    requireCapability(await this.membershipOf(ministryId), userId, capability);
  }

  /** O que a pessoa pode fazer no ministério; 403 para quem não participa. */
  async capabilitiesOf(userId: string, ministryId: string): Promise<Capability[]> {
    const state = await this.membershipOf(ministryId);
    requireActiveMember(state, userId);
    const member = activeMember(state, userId);
    return CAPABILITIES.filter((capability) => memberCan(member, state.roles, capability));
  }

  private async membershipOf(ministryId: string): Promise<MembershipState> {
    requireFound(await this.memberships.find(ministryId));
    return this.memberships.load(ministryId);
  }
}
