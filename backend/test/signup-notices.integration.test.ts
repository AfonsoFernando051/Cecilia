import { generateKeyPairSync } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { PostgresAccountNotifications } from '../src/notifications';
import { PostgresSignupNotices } from '../src/notifications/infrastructure/postgres-signup-notices';
import { startHarness, type Harness } from './harness';
import { ministryFixtures } from './ministry-fixtures';

const HOUR_MS = 60 * 60 * 1000;
/** O canal do Android fica ligado; os testes leem as consultas, e nada sai para o Google. */
const fcm = {
  projectId: 'cecilia-teste',
  clientEmail: 'push@cecilia-teste.iam.gserviceaccount.com',
  privateKey: generateKeyPairSync('rsa', {
    modulusLength: 2048,
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
    publicKeyEncoding: { type: 'spki', format: 'pem' },
  }).privateKey,
};

let api: Harness;
let source: PostgresSignupNotices;
const { account } = ministryFixtures(() => api);

beforeAll(async () => {
  api = await startHarness({ push: { fcm } });
  source = new PostgresSignupNotices(api.database as never);
}, 30_000);
afterAll(() => api?.stop());

// Cada teste começa sem administradores nem contas recentes.
beforeEach(async () => {
  await api.database.query(
    `UPDATE users SET is_admin = false, created_at = now() - interval '90 days'`,
  );
});

async function administrator() {
  const admin = await account();
  await api.database.query('UPDATE users SET is_admin = true WHERE id = $1', [admin.userId]);
  return admin;
}

async function newcomer(displayName: string, createdAt?: string) {
  const { userId } = await account();
  await api.database.query(
    'UPDATE users SET display_name = $2, created_at = COALESCE($3, created_at) WHERE id = $1',
    [userId, displayName, createdAt ?? null],
  );
  return userId;
}

const askDeletion = (userId: string) =>
  api.database.query(
    `INSERT INTO account_deletions (user_id, purge_after) VALUES ($1, now() + interval '30 days')`,
    [userId],
  );

describe('the choice of each administrator', () => {
  it('starts with both on and keeps what the person chose, only for them', async () => {
    const admin = await administrator();
    const other = await administrator();

    const before = await api.request('/admin/signup-notices', admin.token);
    expect(before.status).toBe(200);
    expect(await before.json()).toEqual({ push: true, email: true });

    const changed = await api.request('/admin/signup-notices', admin.token, {
      method: 'PUT',
      body: { push: false, email: true },
    });
    expect(changed.status).toBe(200);
    const after = await api.request('/admin/signup-notices', admin.token);
    expect(await after.json()).toEqual({ push: false, email: true });
    const others = await api.request('/admin/signup-notices', other.token);
    expect(await others.json()).toEqual({ push: true, email: true });
  });

  it('is refused to anyone who does not administer the platform, and to a wrong body', async () => {
    const { token } = await account();
    const admin = await administrator();
    const put = (as: string, body: Record<string, unknown>) =>
      api.request('/admin/signup-notices', as, { method: 'PUT', body });

    expect((await api.request('/admin/signup-notices')).status).toBe(401);
    expect((await api.request('/admin/signup-notices', token)).status).toBe(403);
    expect((await put(token, { push: true, email: true })).status).toBe(403);
    expect((await put(admin.token, { push: true })).status).toBe(400);
  });
});

describe('who is told, and about whom', () => {
  it('reaches administrators with an active device who did not turn the notice off', async () => {
    const admin = await administrator();
    const member = await account();
    for (const [token, device] of [
      [admin.token, 'fcm-admin'],
      [member.token, 'fcm-member'],
    ] as const) {
      const response = await api.request('/push/subscriptions', token, {
        body: { platform: 'android', token: device },
      });
      expect(response.status).toBe(204);
    }

    expect(await source.pushRecipients()).toMatchObject([
      { userId: admin.userId, devices: [{ platform: 'android', token: 'fcm-admin' }] },
    ]);

    await source.save(admin.userId, { push: false, email: false });
    expect(await source.pushRecipients()).toEqual([]);
    expect(await source.emailRecipients()).toEqual([]);
  });

  it('gives each new account once per administrator, without the own one or the ones leaving', async () => {
    const admin = await administrator();
    const other = await administrator();
    await api.database.query(`UPDATE users SET created_at = now() - interval '90 days'`);
    await api.database.query('UPDATE users SET created_at = now() WHERE id = $1', [admin.userId]);
    await newcomer('Maria da Silva');
    await askDeletion(await newcomer('Quem desistiu'));

    const [one, two] = await Promise.all([
      source.claimNewcomers(admin.userId, HOUR_MS),
      source.claimNewcomers(admin.userId, HOUR_MS),
    ]);

    expect([...one, ...two]).toEqual(['Maria da Silva']);
    expect(await source.claimNewcomers(other.userId, HOUR_MS)).toContain('Maria da Silva');
  });

  it('leaves the accounts older than the window to the digest', async () => {
    const admin = await administrator();
    await newcomer('Antiga', new Date(Date.now() - 2 * HOUR_MS).toISOString());

    expect(await source.claimNewcomers(admin.userId, HOUR_MS)).toEqual([]);
  });

  it('counts the day of the digest in São Paulo', async () => {
    const admin = await administrator();
    await newcomer('Véspera', '2026-03-10T02:59:59.000Z');
    await newcomer('Primeira', '2026-03-10T03:00:00.000Z');
    await newcomer('Última', '2026-03-11T02:59:59.000Z');
    await newcomer('Seguinte', '2026-03-11T03:00:00.000Z');

    expect(await source.newcomersOn('2026-03-10', admin.userId)).toEqual(['Primeira', 'Última']);
  });

  it('claims a digest once, until it is released', async () => {
    const { userId } = await administrator();

    expect(await source.claimDigest(userId, '2026-03-10')).toBe(true);
    expect(await source.claimDigest(userId, '2026-03-10')).toBe(false);
    await source.releaseDigest(userId, '2026-03-10');
    expect(await source.claimDigest(userId, '2026-03-10')).toBe(true);
  });
});

it('forgets the notices that no longer matter and everything about an erased account', async () => {
  const admin = await administrator();
  const gone = await newcomer('Maria da Silva');
  await source.claimNewcomers(admin.userId, HOUR_MS);
  await source.claimDigest(admin.userId, '2026-03-10');
  await source.save(admin.userId, { push: true, email: false });
  const kept = async () =>
    (
      await api.database.query<{ notices: number; digests: number; preferences: number }>(
        `SELECT (SELECT count(*)::int FROM signup_notices WHERE recipient_id = $1) AS notices,
                (SELECT count(*)::int FROM signup_digests WHERE recipient_id = $1) AS digests,
                (SELECT count(*)::int FROM signup_notice_preferences WHERE user_id = $1)
                  AS preferences`,
        [admin.userId],
      )
    ).rows[0];
  const erasure = new PostgresAccountNotifications(api.database as never);

  await source.forgetNoticesOlderThan(HOUR_MS);
  expect((await kept())?.notices).toBe(1);
  await erasure.erase(gone);
  expect(await kept()).toEqual({ notices: 0, digests: 1, preferences: 1 });

  await source.claimNewcomers(admin.userId, HOUR_MS);
  await erasure.erase(admin.userId);
  expect(await kept()).toEqual({ notices: 0, digests: 0, preferences: 0 });
});
