import { describe, expect, it } from 'vitest';
import { createMockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { users } = MOCK_IDS;

async function signedIn(userId: string) {
  const mock = createMockApiClient({ latencyMs: 0 });
  await mock.controls.signInAs(userId);
  return mock;
}

const everyone = { query: '', page: 1, pageSize: 20 };

describe('mock admin api', () => {
  it('lists who has a role first, then the others by name', async () => {
    const { client } = await signedIn(users.carla);

    const found = await client.admin.searchUsers(everyone);

    expect(found.items.map((user) => user.id)).toEqual([users.carla, users.ana, users.bruno]);
    expect(found.total).toBe(3);
  });

  it.each(['BRUNO', 'bruno@exemplo'])('finds a user by name or email with %s', async (query) => {
    const { client } = await signedIn(users.carla);

    const found = await client.admin.searchUsers({ ...everyone, query });

    expect(found.items.map((user) => user.id)).toEqual([users.bruno]);
  });

  it('pages the results', async () => {
    const { client } = await signedIn(users.carla);

    const found = await client.admin.searchUsers({ query: '', page: 2, pageSize: 2 });

    expect(found.items.map((user) => user.id)).toEqual([users.bruno]);
    expect(found).toMatchObject({ page: 2, pageSize: 2, total: 3 });
  });

  it('grants and removes a role', async () => {
    const { client } = await signedIn(users.carla);

    const granted = await client.admin.setRole(users.bruno, 'moderator', true);
    expect(granted.isModerator).toBe(true);

    const removed = await client.admin.setRole(users.bruno, 'moderator', false);
    expect(removed.isModerator).toBe(false);
  });

  it('keeps at least one platform administrator', async () => {
    const { client } = await signedIn(users.carla);

    await expect(client.admin.setRole(users.carla, 'admin', false)).rejects.toMatchObject({
      kind: 'conflict',
      message: 'last_platform_administrator',
    });
  });

  it('lets an administrator leave once another one exists', async () => {
    const { client } = await signedIn(users.carla);
    await client.admin.setRole(users.ana, 'admin', true);

    const left = await client.admin.setRole(users.carla, 'admin', false);

    expect(left.isAdmin).toBe(false);
    await expect(client.admin.searchUsers(everyone)).rejects.toMatchObject({ kind: 'forbidden' });
  });

  it('refuses who is not an administrator', async () => {
    const { client } = await signedIn(users.ana);

    await expect(client.admin.searchUsers(everyone)).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(client.admin.setRole(users.ana, 'admin', true)).rejects.toMatchObject({
      kind: 'forbidden',
    });
  });

  it('does not find an account that does not exist', async () => {
    const { client } = await signedIn(users.carla);

    await expect(client.admin.setRole('nobody', 'moderator', true)).rejects.toMatchObject({
      kind: 'not_found',
    });
  });
});

describe('account deletion of platform administrators (BR24)', () => {
  it('refuses the only administrator', async () => {
    const { client } = await signedIn(users.carla);

    await expect(client.session.requestAccountDeletion('qualquer')).rejects.toMatchObject({
      kind: 'conflict',
      message: 'last_platform_administrator',
    });
  });

  it('accepts once another person administers', async () => {
    const { client, controls } = await signedIn(users.carla);
    await client.admin.setRole(users.bruno, 'admin', true);
    await controls.signInAs(users.bruno);

    await expect(client.session.requestAccountDeletion('qualquer')).resolves.toBeDefined();
  });
});
