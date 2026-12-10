import type { PlatformRole, User } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { RecordingTransactions, refusalOf } from '../../kernel/application/fakes';
import { PlatformRoles } from './platform-roles';
import type { PlatformRoleRecord, PlatformRoleRepository } from './ports';

const account = (id: string, roles: Partial<User> = {}): User => ({
  id,
  displayName: id,
  email: `${id}@x.test`,
  isModerator: false,
  isAdmin: false,
  ...roles,
});

class FakeRoles implements PlatformRoleRepository {
  readonly records: PlatformRoleRecord[] = [];
  readonly searches: unknown[] = [];

  constructor(readonly accounts: User[]) {}

  async lockAdminIds() {
    return this.accounts.filter((user) => user.isAdmin).map((user) => user.id);
  }
  async findManageable(userId: string) {
    return this.accounts.find((user) => user.id === userId) ?? null;
  }
  async setRole(userId: string, role: PlatformRole, granted: boolean) {
    const index = this.accounts.findIndex((user) => user.id === userId);
    const current = this.accounts[index];
    if (!current) throw new Error(`Unknown account ${userId}`);
    const changed = { ...current, [role === 'admin' ? 'isAdmin' : 'isModerator']: granted };
    this.accounts[index] = changed;
    return changed;
  }
  async record(change: PlatformRoleRecord) {
    this.records.push(change);
  }
  async search(sought: string, limit: number, offset: number) {
    this.searches.push({ sought, limit, offset });
    return { items: this.accounts, total: this.accounts.length };
  }
}

const admin = account('ana', { isAdmin: true });

function setup(...accounts: User[]) {
  const roles = new FakeRoles([admin, ...accounts]);
  const transactions = new RecordingTransactions();
  return { roles, transactions, service: new PlatformRoles({ roles, transactions }) };
}

describe('PlatformRoles.search', () => {
  it('looks for the text without case or accents, one page at a time', async () => {
    const { roles, service } = setup();

    const found = await service.search({ query: '  JOÃO ', page: 3, pageSize: 10 });

    expect(roles.searches).toEqual([{ sought: 'joao', limit: 10, offset: 20 }]);
    expect(found).toEqual({ items: [admin], page: 3, pageSize: 10, total: 1 });
  });
});

describe('PlatformRoles.setRole', () => {
  it('grants a role and records who did it', async () => {
    const { roles, transactions, service } = setup(account('bruno'));

    const changed = await service.setRole(admin, 'bruno', 'moderator', true);

    expect(changed.isModerator).toBe(true);
    expect(roles.records).toEqual([
      { actorId: 'ana', targetId: 'bruno', role: 'moderator', granted: true },
    ]);
    expect(transactions.committed).toBe(1);
  });

  it('records nothing when the account already is as asked', async () => {
    const { roles, service } = setup(account('bruno'));

    await service.setRole(admin, 'bruno', 'moderator', false);

    expect(roles.records).toEqual([]);
  });

  it('refuses an actor who stopped being administrator meanwhile', async () => {
    const { roles, service } = setup(account('bruno'));

    const refusal = await refusalOf(
      service.setRole(account('carla', { isAdmin: true }), 'bruno', 'admin', true),
    );

    expect(refusal).toEqual({ kind: 'forbidden', code: undefined });
    expect(roles.records).toEqual([]);
  });

  it('does not find an account that cannot receive roles', async () => {
    const { service } = setup();

    expect(await refusalOf(service.setRole(admin, 'nobody', 'moderator', true))).toEqual({
      kind: 'not-found',
      code: undefined,
    });
  });

  it('keeps at least one administrator', async () => {
    const { roles, service } = setup();

    expect(await refusalOf(service.setRole(admin, 'ana', 'admin', false))).toEqual({
      kind: 'conflict',
      code: 'last_platform_administrator',
    });
    expect(roles.records).toEqual([]);
  });
});
