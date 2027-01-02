import {
  CAPABILITIES,
  acceptInvitation,
  applyMembershipChange,
  revokeInvitation,
  type Invitation,
  type MembershipChange,
  type Ministry,
  type MinistryKind,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { MinistriesApi, MinistryDetail } from '../../ports';
import type { MockContext } from '../context';
import { copy, type StoredMembership } from '../database';

export function createMinistriesApi(ctx: MockContext): MinistriesApi {
  const findMinistry = (ministryId: string): Ministry => {
    const ministry = ctx.db().ministries.find((m) => m.id === ministryId);
    if (!ministry) throw new ApiError('not_found');
    return ministry;
  };

  /** Num espaço pessoal ninguém entra, sai ou muda de permissão (ADR-028). */
  const requireGroup = (ministryId: string) => {
    if (findMinistry(ministryId).kind === 'personal') {
      throw new ApiError('conflict', 'personal_space');
    }
  };

  const isActive = ({ members }: StoredMembership, userId: string) =>
    members.some((member) => member.userId === userId && member.status === 'active');

  /** Quem volta depois começa sem a escala antiga, e sem o motivo que deu (BR59). */
  const leaveRosters = (ministryId: string, userId: string) => {
    const { events, rosters } = ctx.db();
    for (const event of events.filter((other) => other.ministryId === ministryId)) {
      const entries = rosters.get(event.id) ?? [];
      rosters.set(
        event.id,
        entries.filter((entry) => entry.userId !== userId),
      );
    }
  };

  /** Muda os membros ou papéis como o servidor: sempre sobra quem administre (BR02). */
  const change = (ministryId: string, membership: StoredMembership, asked: MembershipChange) => {
    const result = applyMembershipChange(membership, asked);
    if (!result.ok)
      throw new ApiError(result.error === 'last-admin' ? 'conflict' : 'not_found', result.error);
    membership.members = [...result.value.members];
    membership.roles = [...result.value.roles];
    if (asked.kind !== 'revoke-member') return;
    const removed = membership.members.find(({ id }) => id === asked.memberId);
    if (!removed) return;
    membership.leftAt.set(removed.userId, ctx.now().toISOString());
    leaveRosters(ministryId, removed.userId);
  };

  /** O convite do código, se ele deixa esta pessoa entrar agora (BR13). */
  const requireAcceptable = (code: string, userId: string) => {
    const invitationId = ctx.db().invitationCodes.get(code.trim());
    for (const [ministryId, membership] of ctx.db().memberships) {
      const invitation = membership.invitations.find(({ id }) => id === invitationId);
      if (!invitation) continue;
      const leftAt = membership.leftAt.get(userId) ?? null;
      const result = acceptInvitation(invitation, { now: ctx.now(), leftAt });
      if (!result.ok) throw new ApiError('conflict', result.error);
      return { ministryId, membership, invitation };
    }
    throw new ApiError('not_found');
  };

  /** Grava o ministério com quem o cria na coordenação, como o servidor. */
  const start = (name: string, kind: MinistryKind, otherRoles: readonly string[]): Ministry => {
    const user = ctx.requireUser();
    const db = ctx.db();
    const ministry: Ministry = { id: ctx.createId('ministry'), name, kind };
    const adminRoleId = ctx.createId('role');
    db.ministries.push(ministry);
    db.memberships.set(ministry.id, {
      roles: [
        { id: adminRoleId, name: 'Coordenação', capabilities: [...CAPABILITIES] },
        ...otherRoles.map((role) => ({ id: ctx.createId('role'), name: role, capabilities: [] })),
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
      leftAt: new Map(),
    });
    return copy(ministry);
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

  /** O espaço pessoal de quem está na sessão, criado se ainda não existir. */
  const personalSpace = () => {
    const { id } = ctx.requireUser();
    const db = ctx.db();
    const mine = db.ministries.find(
      (ministry) =>
        ministry.kind === 'personal' &&
        db.memberships.get(ministry.id)?.members.some((member) => member.userId === id),
    );
    return mine ? copy(mine) : start('Meu espaço', 'personal', []);
  };

  return {
    async listMine() {
      await ctx.simulate();
      const user = ctx.requireUser();
      // Como no servidor, toda conta tem o espaço pessoal sem pedir (BR20).
      personalSpace();
      const db = ctx.db();
      const ordered = [...db.ministries].sort(
        (a, b) => Number(a.kind === 'personal') - Number(b.kind === 'personal'),
      );
      return ordered.flatMap((ministry) => {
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
    async create({ name }) {
      await ctx.simulate();
      ctx.requireUser();
      if (!name.trim()) throw new ApiError('validation');
      return start(name.trim(), 'group', ['Músicos']);
    },
    async openPersonalSpace() {
      await ctx.simulate();
      return personalSpace();
    },
    async applyChange(ministryId, asked) {
      await ctx.simulate();
      ctx.requireCapability(ministryId, 'manage_members');
      requireGroup(ministryId);
      const membership = ctx.requireMembership(ministryId);
      change(ministryId, membership, asked);
      return detail(ministryId, membership);
    },
    async leave(ministryId) {
      await ctx.simulate();
      const user = ctx.requireUser();
      const membership = ctx.requireMembership(ministryId);
      requireGroup(ministryId);
      const me = membership.members.find((member) => member.userId === user.id);
      if (!me) throw new ApiError('forbidden');
      change(ministryId, membership, { kind: 'revoke-member', memberId: me.id });
    },
    async createInvitation(ministryId, roleId) {
      await ctx.simulate();
      ctx.requireCapability(ministryId, 'manage_members');
      requireGroup(ministryId);
      const membership = ctx.requireMembership(ministryId);
      if (!membership.roles.some((r) => r.id === roleId)) throw new ApiError('validation');
      const invitation: Invitation = {
        id: ctx.createId('invitation'),
        ministryId,
        roleId,
        status: 'pending',
        createdAt: ctx.now().toISOString(),
        expiresAt: null,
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
    async previewInvitation(code) {
      await ctx.simulate();
      const user = ctx.requireUser();
      const { ministryId, membership, invitation } = requireAcceptable(code, user.id);
      return copy({
        ministry: findMinistry(ministryId),
        roleName: membership.roles.find(({ id }) => id === invitation.roleId)?.name ?? '',
        alreadyMember: isActive(membership, user.id),
      });
    },
    async acceptInvitation(code) {
      await ctx.simulate();
      const user = ctx.requireUser();
      const { ministryId, membership, invitation } = requireAcceptable(code, user.id);
      if (!isActive(membership, user.id)) {
        membership.members = membership.members.filter(({ userId }) => userId !== user.id);
        membership.members.push({
          id: ctx.createId('member'),
          userId: user.id,
          displayName: user.displayName,
          roleId: invitation.roleId,
          status: 'active',
        });
      }
      return copy(findMinistry(ministryId));
    },
  };
}
