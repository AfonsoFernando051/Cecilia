import {
  leavesPlatformWithoutAdmin,
  normalizeSearchText,
  type PlatformRole,
  type User,
} from '@missa/domain';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Transactions } from '../../kernel/application/ports';
import type { PlatformRoleRepository } from './ports';

export interface UserSearch {
  readonly query: string;
  readonly page: number;
  readonly pageSize: number;
}

interface Dependencies {
  readonly roles: PlatformRoleRepository;
  readonly transactions: Transactions;
}

const holds = (user: User, role: PlatformRole) =>
  role === 'admin' ? user.isAdmin : user.isModerator;

/** Papéis globais das contas, geridos por quem administra a plataforma (BR24). */
export class PlatformRoles {
  constructor(private readonly dependencies: Dependencies) {}

  async search({ query, page, pageSize }: UserSearch) {
    const sought = normalizeSearchText(query.trim());
    const found = await this.dependencies.roles.search(sought, pageSize, (page - 1) * pageSize);
    return { items: found.items, page, pageSize, total: found.total };
  }

  setRole(actor: User, userId: string, role: PlatformRole, granted: boolean): Promise<User> {
    const { roles, transactions } = this.dependencies;
    return transactions.run(async () => {
      // A trava põe em fila as mudanças concorrentes; quem perdeu o papel nesse meio-tempo
      // não decide mais.
      const adminIds = await roles.lockAdminIds();
      if (!adminIds.includes(actor.id)) throw new ApplicationError('forbidden');
      const target = requireFound(await roles.findManageable(userId));
      if (holds(target, role) === granted) return target;
      if (leavesPlatformWithoutAdmin(adminIds, { userId, role, granted })) {
        throw new ApplicationError('conflict', 'last_platform_administrator');
      }
      const changed = await roles.setRole(userId, role, granted);
      await roles.record({ actorId: actor.id, targetId: userId, role, granted });
      return changed;
    });
  }
}
