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
    requireActiveMember(await this.membershipOf(ministryId, userId), userId);
  }

  async requireCapability(
    userId: string,
    ministryId: string,
    capability: Capability,
  ): Promise<void> {
    requireCapability(await this.membershipOf(ministryId, userId), userId, capability);
  }

  /** O que a pessoa pode fazer no ministério; 403 para quem não participa. */
  async capabilitiesOf(userId: string, ministryId: string): Promise<Capability[]> {
    const state = await this.membershipOf(ministryId, userId);
    requireActiveMember(state, userId);
    const member = activeMember(state, userId);
    return CAPABILITIES.filter((capability) => memberCan(member, state.roles, capability));
  }

  /**
   * Como o repertório compartilhado diz de onde veio (BR40): o nome do ministério ou, no
   * espaço pessoal, o da pessoa, porque "Meu espaço" não diria nada a quem recebe.
   */
  async sharingName(ministryId: string): Promise<{ name: string; personal: boolean }> {
    const ministry = requireFound(await this.memberships.find(ministryId));
    if (ministry.kind === 'group') return { name: ministry.name, personal: false };
    const { members } = await this.memberships.load(ministryId);
    const owner = members.find((member) => member.status === 'active') ?? members[0];
    return { name: owner?.displayName ?? ministry.name, personal: true };
  }

  /** Quem participa hoje do ministério. Quem pergunta já conferiu o acesso. */
  async activeMembers(ministryId: string): Promise<{ userId: string; displayName: string }[]> {
    const { members } = await this.memberships.load(ministryId);
    return members
      .filter(({ status }) => status === 'active')
      .map(({ userId, displayName }) => ({ userId, displayName }));
  }

  private async membershipOf(ministryId: string, userId: string): Promise<MembershipState> {
    requireFound(await this.memberships.find(ministryId));
    return this.memberships.load(ministryId, userId);
  }
}
