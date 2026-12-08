import type { MinistryDetail } from '@missa/api-client';
import { applyMembershipChange, CAPABILITIES, memberCan } from '@missa/domain';
import type { MembershipChange, MembershipState, Ministry } from '@missa/domain';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import { activeMember, requireActiveMember, requireCapability, requireGroup } from './access';
import type { InvitationRepository, MembershipRepository } from './ports';

export class Memberships {
  constructor(
    private readonly memberships: MembershipRepository,
    private readonly invitations: InvitationRepository,
    private readonly transactions: Transactions,
  ) {}

  async detail(userId: string, ministryId: string): Promise<MinistryDetail> {
    const ministry = requireFound(await this.memberships.find(ministryId));
    const state = await this.memberships.load(ministryId);
    requireActiveMember(state, userId);
    return this.viewOf(ministry, state, userId);
  }

  change(userId: string, ministryId: string, change: MembershipChange): Promise<MinistryDetail> {
    return this.transactions.run(async () => {
      const ministry = requireFound(await this.memberships.lock(ministryId));
      const state = await this.memberships.load(ministryId);
      requireCapability(state, userId, 'manage_members');
      requireGroup(ministry);
      // Regra do domínio: alvo precisa ser deste ministério e sobrar um administrador.
      const result = applyMembershipChange(state, change);
      if (!result.ok) {
        throw result.error === 'last-admin'
          ? new ApplicationError('conflict', result.error)
          : new ApplicationError('not-found');
      }
      await this.memberships.save(ministryId, change);
      return this.viewOf(ministry, await this.memberships.load(ministryId), userId);
    });
  }

  /**
   * O que a pessoa vê do ministério. Não exige associação: quem acabou de sair ainda recebe
   * o resultado da própria ação, sem convites nem capacidades.
   */
  private async viewOf(
    ministry: Ministry,
    state: MembershipState,
    userId: string,
  ): Promise<MinistryDetail> {
    const me = activeMember(state, userId);
    const canManage = memberCan(me, state.roles, 'manage_members');
    return {
      ministry,
      members: state.members,
      roles: state.roles,
      // Convites só são visíveis para quem gerencia membros.
      invitations: canManage ? await this.invitations.find({ ministryId: ministry.id }) : [],
      myCapabilities: CAPABILITIES.filter((capability) => memberCan(me, state.roles, capability)),
    };
  }
}
