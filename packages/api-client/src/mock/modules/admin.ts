import { leavesPlatformWithoutAdmin, normalizeSearchText, type User } from '@missa/domain';
import { ApiError } from '../../errors';
import type { AdminApi } from '../../ports';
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
  };
}
