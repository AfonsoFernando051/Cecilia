import { mondayOf } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { createMockApiClient } from './create-mock-api-client';
import { MOCK_IDS } from './fixtures/ids';

const { users } = MOCK_IDS;

async function signedIn(userId: string, options: { readonly now?: () => Date } = {}) {
  const mock = createMockApiClient({ latencyMs: 0, ...options });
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

  describe('link fill (ADR-032)', () => {
    it('is refused to anyone who does not administer the platform', async () => {
      const { client } = await signedIn(users.ana);

      await expect(client.admin.linkFillStatus()).rejects.toMatchObject({ kind: 'forbidden' });
      await expect(client.admin.requestLinkFill()).rejects.toMatchObject({ kind: 'forbidden' });
    });

    it('starts without a request and counts the songs that have no link', async () => {
      const { client } = await signedIn(users.carla);
      const catalog = await client.songs.search({ query: '', page: 1, pageSize: 100 });

      const status = await client.admin.linkFillStatus();

      expect(status).toMatchObject({
        available: { youtube: true, spotify: true },
        request: null,
        remaining: {
          youtube: { unsearched: catalog.total },
          spotify: { unsearched: catalog.total },
        },
      });
    });

    it('opens one request, keeps it however many times it is asked, and writes nothing', async () => {
      const { client } = await signedIn(users.carla);

      const first = await client.admin.requestLinkFill();
      const again = await client.admin.requestLinkFill();

      expect(first.request).toMatchObject({ state: 'open', filled: { youtube: 0, spotify: 0 } });
      expect(again.request?.id).toBe(first.request?.id);
      const before = (await client.admin.linkFillStatus()).remaining;
      expect(before.youtube.withoutLink).toBeGreaterThan(0);
    });

    it('finishes the simulated request on the next reading, without inventing links', async () => {
      const { client } = await signedIn(users.carla);
      const asked = await client.admin.requestLinkFill();
      const withoutLink = asked.remaining;

      const done = await client.admin.linkFillStatus();

      expect(done.request).toMatchObject({
        id: asked.request?.id,
        state: 'completed',
        filled: { youtube: 0, spotify: 0 },
      });
      expect(done.request?.completedAt).not.toBeNull();
      expect(done.remaining).toEqual(withoutLink);
      expect((await client.admin.requestLinkFill()).request?.id).not.toBe(asked.request?.id);
    });
  });
});

describe('mock usage', () => {
  it('shows twelve fictitious weeks to administrators, up to the current one', async () => {
    // Domingo à noite em São Paulo, quando em UTC já é a segunda-feira seguinte.
    const sundayNight = new Date('2026-12-28T00:30:00.000Z');
    const { client } = await signedIn(users.carla, { now: () => sundayNight });

    const { weeks } = await client.admin.usage();

    expect(weeks).toHaveLength(12);
    expect(weeks.map((week) => week.startsOn)).toEqual(
      weeks.map((week) => mondayOf(week.startsOn)),
    );
    expect(weeks[0]?.startsOn).toBe('2026-12-21');
  });

  it('is refused to the others', async () => {
    const { client } = await signedIn(users.ana);

    await expect(client.admin.usage()).rejects.toMatchObject({ kind: 'forbidden' });
  });
});

describe('mock sign-up notices (BR85)', () => {
  it('keeps the choice of each administrator, starting with both on', async () => {
    const { client } = await signedIn(users.carla);

    expect(await client.admin.signupNotices()).toEqual({ push: true, email: true });
    await client.admin.changeSignupNotices({ push: true, email: false });
    expect(await client.admin.signupNotices()).toEqual({ push: true, email: false });
  });

  it('is refused to the others', async () => {
    const { client } = await signedIn(users.ana);

    await expect(client.admin.signupNotices()).rejects.toMatchObject({ kind: 'forbidden' });
    await expect(
      client.admin.changeSignupNotices({ push: true, email: true }),
    ).rejects.toMatchObject({ kind: 'forbidden' });
  });
});
