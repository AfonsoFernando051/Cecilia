import type { IssuedInvitation } from '@missa/api-client';
import { acceptInvitation, revokeInvitation } from '@missa/domain';
import type { Invitation, Ministry } from '@missa/domain';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import { requireCapability, requireGroup } from './access';
import type {
  InvitationCodes,
  InvitationFilter,
  InvitationRepository,
  MembershipRepository,
} from './ports';

const VALIDITY_DAYS = 7;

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
        validityDays: VALIDITY_DAYS,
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

  accept(userId: string, code: string): Promise<Ministry> {
    const { memberships, invitations, codes, transactions } = this.deps;
    const filter = { codeHash: codes.hash(code) };
    return transactions.run(async () => {
      const { ministryId } = await this.requireInvitation(filter);
      const ministry = requireFound(await memberships.lock(ministryId));
      // Lido de novo depois da trava: outra pessoa pode ter usado o código enquanto isso.
      const invitation = await this.requireInvitation(filter);
      const result = acceptInvitation(invitation, await invitations.now());
      if (!result.ok) throw new ApplicationError('conflict', result.error);
      await invitations.markAccepted(invitation.id, userId);
      await memberships.admit(ministryId, userId, invitation.roleId);
      return ministry;
    });
  }

  private async requireInvitation(filter: InvitationFilter): Promise<Invitation> {
    const [invitation] = await this.deps.invitations.find(filter);
    return requireFound(invitation);
  }
}
