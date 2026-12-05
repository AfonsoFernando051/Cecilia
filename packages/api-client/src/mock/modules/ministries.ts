import {
  CAPABILITIES,
  acceptInvitation,
  applyMembershipChange,
  revokeInvitation,
  type Invitation,
  type Ministry,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { MinistriesApi, MinistryDetail } from '../../ports';
import type { MockContext } from '../context';
import { copy, type StoredMembership } from '../database';

const INVITATION_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export function createMinistriesApi(ctx: MockContext): MinistriesApi {
  const findMinistry = (ministryId: string): Ministry => {
    const ministry = ctx.db().ministries.find((m) => m.id === ministryId);
    if (!ministry) throw new ApiError('not_found');
    return ministry;
  };

  /** Não exige associação: depois de sair, quem pediu ainda recebe o resultado, sem convites. */
  const detail = (ministryId: string, membership: StoredMembership): MinistryDetail => {
    const canManage = ctx.can(ministryId, 'manage_members');
    return copy({
      ministry: findMinistry(ministryId),
      members: membership.members,
      roles: membership.roles,
      // Convites só são visíveis para quem gerencia membros.
      invitations: canManage ? membership.invitations : [],
      myCapabilities: CAPABILITIES.filter((c) => ctx.can(ministryId, c)),
    });
  };

  return {
    async listMine() {
      await ctx.simulate();
      const user = ctx.requireUser();
      const db = ctx.db();
      return db.ministries.flatMap((ministry) => {
        const membership = db.memberships.get(ministry.id);
        const member = membership?.members.find(
          (m) => m.userId === user.id && m.status === 'active',
        );
        if (!membership || !member) return [];
        const role = membership.roles.find((r) => r.id === member.roleId);
        return [
          copy({
            ministry,
            roleName: role?.name ?? '',
            capabilities: role?.capabilities ?? [],
            memberCount: membership.members.filter((m) => m.status === 'active').length,
          }),
        ];
      });
    },
    async get(ministryId) {
      await ctx.simulate();
      return detail(ministryId, ctx.requireMembership(ministryId));
    },
    async create({ name, community }) {
      await ctx.simulate();
      const user = ctx.requireUser();
      if (!name.trim()) throw new ApiError('validation');
      const db = ctx.db();
      const ministry: Ministry = {
        id: ctx.createId('ministry'),
        name: name.trim(),
        community: community.trim(),
      };
      const adminRoleId = ctx.createId('role');
      db.ministries.push(ministry);
      db.memberships.set(ministry.id, {
        roles: [
          { id: adminRoleId, name: 'Coordenação', capabilities: [...CAPABILITIES] },
          { id: ctx.createId('role'), name: 'Músicos', capabilities: [] },
        ],
        members: [
          {
            id: ctx.createId('member'),
            userId: user.id,
            displayName: user.displayName,
            roleId: adminRoleId,
            status: 'active',
          },
        ],
        invitations: [],
      });
      return copy(ministry);
    },
    async applyChange(ministryId, change) {
      await ctx.simulate();
      ctx.requireCapability(ministryId, 'manage_members');
      const membership = ctx.requireMembership(ministryId);
      const result = applyMembershipChange(membership, change);
      if (!result.ok)
        throw new ApiError(result.error === 'last-admin' ? 'conflict' : 'not_found', result.error);
      membership.members = [...result.value.members];
      membership.roles = [...result.value.roles];
      return detail(ministryId, membership);
    },
    async createInvitation(ministryId, roleId) {
      await ctx.simulate();
      ctx.requireCapability(ministryId, 'manage_members');
      const membership = ctx.requireMembership(ministryId);
      if (!membership.roles.some((r) => r.id === roleId)) throw new ApiError('validation');
      const invitation: Invitation = {
        id: ctx.createId('invitation'),
        ministryId,
        roleId,
        status: 'pending',
        expiresAt: new Date(ctx.now().getTime() + INVITATION_DAYS * DAY_MS).toISOString(),
      };
      membership.invitations.push(invitation);
      const code = ctx.createId('convite');
      ctx.db().invitationCodes.set(code, invitation.id);
      return copy({ ...invitation, code });
    },
    async revokeInvitation(ministryId, invitationId) {
      await ctx.simulate();
      ctx.requireCapability(ministryId, 'manage_members');
      const membership = ctx.requireMembership(ministryId);
      const index = membership.invitations.findIndex((i) => i.id === invitationId);
      const invitation = membership.invitations[index];
      if (!invitation) throw new ApiError('not_found');
      const result = revokeInvitation(invitation);
      if (!result.ok) throw new ApiError('conflict', result.error);
      membership.invitations[index] = result.value;
      return copy(result.value);
    },
    async acceptInvitation(code) {
      await ctx.simulate();
      const user = ctx.requireUser();
      const db = ctx.db();
      const invitationId = db.invitationCodes.get(code.trim());
      for (const [ministryId, membership] of db.memberships) {
        const index = membership.invitations.findIndex((i) => i.id === invitationId);
        const invitation = membership.invitations[index];
        if (!invitation) continue;
        const result = acceptInvitation(invitation, ctx.now());
        if (!result.ok) throw new ApiError('conflict', result.error);
        membership.invitations[index] = result.value;
        if (!membership.members.some((m) => m.userId === user.id && m.status === 'active')) {
          membership.members.push({
            id: ctx.createId('member'),
            userId: user.id,
            displayName: user.displayName,
            roleId: invitation.roleId,
            status: 'active',
          });
        }
        return copy(findMinistry(ministryId));
      }
      throw new ApiError('not_found');
    },
  };
}
