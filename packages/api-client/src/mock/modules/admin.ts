import {
  leavesPlatformWithoutAdmin,
  normalizeSearchText,
  type MediaProvider,
  type User,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { AdminApi, LinkFillStatus } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

const hasRole = (user: User) => user.isAdmin || user.isModerator;

const byRoleThenName = (a: User, b: User) =>
  Number(hasRole(b)) - Number(hasRole(a)) || a.displayName.localeCompare(b.displayName, 'pt-BR');

export function createAdminApi(ctx: MockContext): AdminApi {
  const requireAdmin = async () => {
    await ctx.simulate();
    if (!ctx.requireUser().isAdmin) throw new ApiError('forbidden');
  };

  const snapshot = (): LinkFillStatus => {
    const db = ctx.db();
    const remaining = (provider: MediaProvider) => {
      const withoutLink = db.songs.filter(
        ({ song }) => song.status === 'published' && !song.links[provider],
      ).length;
      return { withoutLink, unsearched: withoutLink };
    };
    return copy({
      available: { youtube: true, spotify: true },
      request: db.linkFill,
      remaining: { youtube: remaining('youtube'), spotify: remaining('spotify') },
    });
  };

  return {
    async searchUsers({ query, page, pageSize }) {
      await requireAdmin();
      const sought = normalizeSearchText(query.trim());
      const found = ctx
        .db()
        .users.filter((user) =>
          normalizeSearchText(`${user.displayName} ${user.email}`).includes(sought),
        )
        .sort(byRoleThenName);
      const items = found.slice((page - 1) * pageSize, page * pageSize);
      return { items: copy(items), page, pageSize, total: found.length };
    },
    async setRole(userId, role, granted) {
      await requireAdmin();
      const db = ctx.db();
      const index = db.users.findIndex((user) => user.id === userId);
      const user = db.users[index];
      if (!user) throw new ApiError('not_found');
      const adminIds = db.users.filter((other) => other.isAdmin).map((other) => other.id);
      if (leavesPlatformWithoutAdmin(adminIds, { userId, role, granted })) {
        throw new ApiError('conflict', 'last_platform_administrator');
      }
      const changed: User = {
        ...user,
        [role === 'admin' ? 'isAdmin' : 'isModerator']: granted,
      };
      db.users[index] = changed;
      return copy(changed);
    },
    /**
     * Demonstração: nenhuma busca roda e nenhum link é inventado. A leitura seguinte ao pedido o
     * conclui sem gravar nada, só para as telas passarem pelos dois estados.
     */
    async linkFillStatus() {
      await requireAdmin();
      const db = ctx.db();
      if (db.linkFill?.state === 'open') {
        db.linkFill = { ...db.linkFill, state: 'completed', completedAt: ctx.now().toISOString() };
      }
      return snapshot();
    },
    async requestLinkFill() {
      await requireAdmin();
      const db = ctx.db();
      if (db.linkFill?.state !== 'open') {
        db.linkFill = {
          id: ctx.createId('link-fill'),
          requestedAt: ctx.now().toISOString(),
          state: 'open',
          filled: { youtube: 0, spotify: 0 },
          failed: 0,
          pausedUntil: { youtube: null, spotify: null },
          completedAt: null,
        };
      }
      return snapshot();
    },
  };
}
