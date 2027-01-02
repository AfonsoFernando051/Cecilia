import type { MinistryDetail } from '@missa/api-client';
import { applyMembershipChange, CAPABILITIES, memberCan } from '@missa/domain';
import type { MembershipChange, MembershipState, Ministry } from '@missa/domain';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import { activeMember, requireActiveMember, requireCapability, requireGroup } from './access';
import type { InvitationRepository, MemberRosters, MembershipRepository } from './ports';

export interface MembershipsDependencies {
  readonly memberships: MembershipRepository;
  readonly invitations: InvitationRepository;
  readonly rosters: MemberRosters;
  readonly transactions: Transactions;
}

export class Memberships {
  constructor(private readonly deps: MembershipsDependencies) {}

  async detail(userId: string, ministryId: string): Promise<MinistryDetail> {
    const ministry = requireFound(await this.deps.memberships.find(ministryId));
    const state = await this.deps.memberships.load(ministryId);
    requireActiveMember(state, userId);
    return this.viewOf(ministry, state, userId);
  }

  change(userId: string, ministryId: string, change: MembershipChange): Promise<MinistryDetail> {
    return this.deps.transactions.run(async () => {
      const ministry = requireFound(await this.deps.memberships.lock(ministryId));
      const state = await this.deps.memberships.load(ministryId);
      requireCapability(state, userId, 'manage_members');
      requireGroup(ministry);
      await this.apply(ministryId, state, change);
      return this.viewOf(ministry, await this.deps.memberships.load(ministryId), userId);
    });
  }

  /** Sair por conta própria não depende de permissão nenhuma, só de participar (BR87). */
  leave(userId: string, ministryId: string): Promise<void> {
    return this.deps.transactions.run(async () => {
      const ministry = requireFound(await this.deps.memberships.lock(ministryId));
      const state = await this.deps.memberships.load(ministryId);
      const me = activeMember(state, userId);
      if (!me) throw new ApplicationError('forbidden');
      requireGroup(ministry);
      await this.apply(ministryId, state, { kind: 'revoke-member', memberId: me.id });
    });
  }

  private async apply(
    ministryId: string,
    state: MembershipState,
    change: MembershipChange,
  ): Promise<void> {
    // Regra do domínio: alvo precisa ser deste ministério e sobrar um administrador.
    const result = applyMembershipChange(state, change);
    if (!result.ok) {
      throw result.error === 'last-admin'
        ? new ApplicationError('conflict', result.error)
        : new ApplicationError('not-found');
    }
    await this.deps.memberships.save(ministryId, change);
    if (change.kind === 'revoke-member') {
      // Quem volta depois começa sem a escala antiga, e sem o motivo que deu (BR59).
      const { userId: leaving } = requireFound(
        state.members.find(({ id }) => id === change.memberId),
      );
      await this.deps.rosters.discardOf(leaving, ministryId);
    }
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
      invitations: canManage ? await this.deps.invitations.find({ ministryId: ministry.id }) : [],
      myCapabilities: CAPABILITIES.filter((capability) => memberCan(me, state.roles, capability)),
    };
  }
}
