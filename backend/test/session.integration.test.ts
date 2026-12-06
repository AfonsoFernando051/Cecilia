import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { postJson, signUp, type TokenSession } from './auth-fixtures';
import { startHarness, type Harness } from './harness';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

type Renewed = Omit<TokenSession, 'user'>;

const refresh = (refreshToken: string) => postJson(api, '/auth/token/refresh', { refreshToken });
const logout = (refreshToken: string) => postJson(api, '/auth/token/logout', { refreshToken });
const meStatus = async (accessToken: string) => (await api.request('/me', accessToken)).status;

async function renew(refreshToken: string): Promise<Renewed> {
  const response = await refresh(refreshToken);
  expect(response.status).toBe(200);
  return (await response.json()) as Renewed;
}

const account = async () => signUp(api);

/** Envelhece a troca de um segredo para além da folga de renovações simultâneas. */
const ageUsedSecrets = (userId: string) =>
  api.database.query(
    `UPDATE auth_refresh_tokens SET used_at = used_at - interval '1 minute'
     WHERE session_id IN (SELECT id FROM auth_sessions WHERE user_id = $1)`,
    [userId],
  );

const setSessionExpiry = (userId: string, offset: string) =>
  api.database.query(
    'UPDATE auth_sessions SET expires_at = now() + $2::interval WHERE user_id = $1',
    [userId, offset],
  );

describe('session renewal', () => {
  it('replaces the refresh secret and keeps the same account', async () => {
    const { session } = await account();

    const response = await refresh(session.refreshToken);

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const renewed = (await response.json()) as Renewed;
    expect(renewed).toEqual({
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      expiresIn: 900,
    });
    expect(renewed.refreshToken).not.toBe(session.refreshToken);
    expect(await (await api.request('/me', renewed.accessToken)).json()).toEqual(session.user);
  });

  it('restarts the 30 days of inactivity on each renewal', async () => {
    const { session } = await account();
    await setSessionExpiry(session.user.id, '1 day');

    await renew(session.refreshToken);

    const { rows } = await api.database.query<{ days: number }>(
      `SELECT round(extract(epoch FROM expires_at - now()) / 86400)::int AS days
       FROM auth_sessions WHERE user_id = $1`,
      [session.user.id],
    );
    expect(rows).toEqual([{ days: 30 }]);
  });

  it('refuses an expired session, for both tokens', async () => {
    const { session } = await account();
    await setSessionExpiry(session.user.id, '-1 second');

    expect((await refresh(session.refreshToken)).status).toBe(401);
    expect(await meStatus(session.accessToken)).toBe(401);
  });

  it('refuses an unknown secret', async () => {
    expect((await refresh('segredo-que-nunca-existiu')).status).toBe(401);
  });

  it('issues a single successor when two renewals arrive together', async () => {
    const { session } = await account();

    const responses = await Promise.all([
      refresh(session.refreshToken),
      refresh(session.refreshToken),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    const winner = responses.find((response) => response.status === 200);
    const loser = responses.find((response) => response.status === 409);
    expect(await loser?.json()).toMatchObject({ message: 'refresh_superseded' });
    // A sessão continua: o sucessor funciona.
    await renew(((await winner?.json()) as Renewed).refreshToken);
  });

  it('ends the whole session when a replaced secret comes back later', async () => {
    const { session } = await account();
    const second = await renew(session.refreshToken);
    await ageUsedSecrets(session.user.id);

    expect((await refresh(session.refreshToken)).status).toBe(401);

    expect((await refresh(second.refreshToken)).status).toBe(401);
    expect(await meStatus(second.accessToken)).toBe(401);
    const { rows } = await api.database.query(
      'SELECT revoked_reason AS reason FROM auth_sessions WHERE user_id = $1',
      [session.user.id],
    );
    expect(rows).toEqual([{ reason: 'reuse' }]);
  });

  it('does not end the other sessions of the account on reuse', async () => {
    const { session, email, password } = await account();
    const other = (await (
      await postJson(api, '/auth/token/login', { email, password })
    ).json()) as TokenSession;
    await renew(session.refreshToken);
    await api.database.query(
      `UPDATE auth_refresh_tokens SET used_at = used_at - interval '1 minute'
       WHERE used_at IS NOT NULL`,
    );

    await refresh(session.refreshToken);

    expect(await meStatus(other.accessToken)).toBe(200);
    await renew(other.refreshToken);
  });
});

describe('logout', () => {
  it('ends the session: neither token works afterwards', async () => {
    const { session, email, password } = await account();
    const other = (await (
      await postJson(api, '/auth/token/login', { email, password })
    ).json()) as TokenSession;

    expect((await logout(session.refreshToken)).status).toBe(204);

    expect((await refresh(session.refreshToken)).status).toBe(401);
    expect(await meStatus(session.accessToken)).toBe(401);
    expect(await meStatus(other.accessToken)).toBe(200);
  });

  it('ends the session even when given a secret that was already replaced', async () => {
    const { session } = await account();
    const second = await renew(session.refreshToken);

    await logout(session.refreshToken);

    expect((await refresh(second.refreshToken)).status).toBe(401);
  });

  it('answers the same for an unknown or already closed session', async () => {
    const { session } = await account();
    await logout(session.refreshToken);

    expect((await logout(session.refreshToken)).status).toBe(204);
    expect((await logout('segredo-que-nunca-existiu')).status).toBe(204);
  });
});

describe('sign in while the password is being changed', () => {
  /** Espera até alguma consulta ficar parada numa trava do banco. */
  const someoneWaitsForALock = async () => {
    const { rows } = await api.database.query<{ waiting: number }>(
      `SELECT count(*)::int AS waiting FROM pg_stat_activity
       WHERE wait_event_type = 'Lock' AND query LIKE '%user_credentials%'`,
    );
    expect(rows[0]?.waiting).toBeGreaterThan(0);
  };

  it('does not open a session with the password that has just been replaced', async () => {
    const { session, email, password } = await account();
    const change = await api.database.connect();
    try {
      await change.query('BEGIN');
      await change.query('UPDATE user_credentials SET password_hash = $2 WHERE email = $1', [
        email,
        'outro-hash',
      ]);
      const attempt = postJson(api, '/auth/token/login', { email, password });
      await vi.waitFor(someoneWaitsForALock, { timeout: 4000 });
      await change.query('COMMIT');

      expect((await attempt).status).toBe(401);
    } finally {
      change.release();
    }
    const { rowCount } = await api.database.query(
      'SELECT id FROM auth_sessions WHERE user_id = $1',
      [session.user.id],
    );
    expect(rowCount).toBe(1);
  });
});
