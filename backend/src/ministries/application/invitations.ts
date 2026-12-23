import type { InvitationPreview, IssuedInvitation } from '@missa/api-client';
import { acceptInvitation, revokeInvitation } from '@missa/domain';
import type { Invitation, Ministry } from '@missa/domain';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import { activeMember, requireCapability, requireGroup } from './access';
import type {
  InvitationCodes,
  InvitationFilter,
  InvitationRepository,
  MembershipRepository,
} from './ports';

export interface InvitationsDependencies {
  readonly memberships: MembershipRepository;
  readonly invitations: InvitationRepository;
  readonly codes: InvitationCodes;
  readonly transactions: Transactions;
}

export class Invitations {
  constructor(private readonly deps: InvitationsDependencies) {}

  issue(userId: string, ministryId: string, roleId: string): Promise<IssuedInvitation> {
    const { memberships, invitations, codes, transactions } = this.deps;
    const code = codes.create();
    return transactions.run(async () => {
      const ministry = requireFound(await memberships.lock(ministryId));
      const state = await memberships.load(ministryId);
      requireCapability(state, userId, 'manage_members');
      requireGroup(ministry);
      if (!state.roles.some((role) => role.id === roleId)) throw new ApplicationError('not-found');
      const invitation = await invitations.insert({
        ministryId,
        roleId,
        codeHash: codes.hash(code),
        createdBy: userId,
      });
      return { ...invitation, code };
    });
  }

  revoke(userId: string, ministryId: string, invitationId: string): Promise<Invitation> {
    const { memberships, invitations, transactions } = this.deps;
    return transactions.run(async () => {
      requireFound(await memberships.lock(ministryId));
      requireCapability(await memberships.load(ministryId), userId, 'manage_members');
      const invitation = await this.requireInvitation({ ministryId, invitationId });
      const result = revokeInvitation(invitation);
      if (!result.ok) throw new ApplicationError('conflict', result.error);
      await invitations.markRevoked(invitationId);
      return result.value;
    });
  }

  /** O convite como a pessoa o vê antes de decidir; não muda nada (BR49). */
  async preview(userId: string, code: string): Promise<InvitationPreview> {
    const { memberships, codes } = this.deps;
    const invitation = await this.requireInvitation({ codeHash: codes.hash(code) });
    await this.requireAcceptable(invitation, userId);
    const ministry = requireFound(await memberships.find(invitation.ministryId));
    const state = await memberships.load(invitation.ministryId, userId);
    const role = requireFound(state.roles.find(({ id }) => id === invitation.roleId));
    return {
      ministry,
      roleName: role.name,
      alreadyMember: activeMember(state, userId) !== undefined,
    };
  }

  accept(userId: string, code: string): Promise<Ministry> {
    const { memberships, codes, transactions } = this.deps;
    const filter = { codeHash: codes.hash(code) };
    return transactions.run(async () => {
      const { ministryId } = await this.requireInvitation(filter);
      const ministry = requireFound(await memberships.lock(ministryId));
      // Lido de novo depois da trava: o convite pode ter sido revogado enquanto isso.
      const invitation = await this.requireInvitation(filter);
      await this.requireAcceptable(invitation, userId);
      await memberships.admit(ministryId, userId, invitation.roleId);
      return ministry;
    });
  }

  private async requireAcceptable(invitation: Invitation, userId: string): Promise<void> {
    const { memberships, invitations } = this.deps;
    const result = acceptInvitation(invitation, {
      now: await invitations.now(),
      leftAt: await memberships.leftAt(invitation.ministryId, userId),
    });
    if (!result.ok) throw new ApplicationError('conflict', result.error);
  }

  private async requireInvitation(filter: InvitationFilter): Promise<Invitation> {
    const [invitation] = await this.deps.invitations.find(filter);
    return requireFound(invitation);
  }
}
