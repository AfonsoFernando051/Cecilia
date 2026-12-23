import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newCredentials, postJson, signUp, type TokenSession } from './auth-fixtures';
import { startHarness, type Harness } from './harness';
import { groups } from './groups';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const harness = () => api;
const me = (accessToken: string) => api.request('/me', accessToken);

describe('sign up', () => {
  it('creates the account and returns tokens that identify it', async () => {
    const response = await postJson(harness(), '/auth/token/signup', {
      displayName: ' Nova Pessoa ',
      email: ' Nova.Pessoa@Example.test ',
      password: 'senha-bem-longa',
    });

    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const session = (await response.json()) as TokenSession;
    expect(session).toEqual({
      user: {
        id: expect.any(String),
        displayName: 'Nova Pessoa',
        email: 'nova.pessoa@example.test',
        isModerator: false,
        isAdmin: false,
      },
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      expiresIn: 900,
    });
    expect(await (await me(session.accessToken)).json()).toEqual(session.user);
  });

  it('stores the password only as an Argon2id hash and the refresh secret only as a hash', async () => {
    const { session, password } = await signUp(harness());

    const { rows } = await api.database.query<{ passwordHash: string; tokenHash: string }>(
      `SELECT credential.password_hash AS "passwordHash", token.token_hash AS "tokenHash"
       FROM user_credentials credential
       JOIN auth_sessions session ON session.user_id = credential.user_id
       JOIN auth_refresh_tokens token ON token.session_id = session.id
       WHERE credential.user_id = $1`,
      [session.user.id],
    );

    expect(rows).toHaveLength(1);
    expect(rows[0]?.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(JSON.stringify(rows)).not.toContain(password);
    expect(JSON.stringify(rows)).not.toContain(session.refreshToken);
    expect(rows[0]?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('creates exactly one account when sign-ups with the same e-mail arrive together', async () => {
    const address = `race-${randomUUID()}@example.test`;
    const attempts = await Promise.all(
      [address, address.toUpperCase(), address, ` ${address} `, address].map((email) =>
        postJson(harness(), '/auth/token/signup', {
          displayName: 'Corrida',
          email,
          password: 'senha-bem-longa',
        }),
      ),
    );

    expect(attempts.map((response) => response.status).sort()).toEqual([201, 409, 409, 409, 409]);
    const accounts = await api.database.query('SELECT id FROM users WHERE email = $1', [address]);
    expect(accounts.rowCount).toBe(1);
  });

  it.each([
    ['an address without domain', { email: 'sem-dominio' }],
    ['a short password', { password: '1234567' }],
    ['a password over 128 characters', { password: 'a'.repeat(129) }],
    ['a blank name', { displayName: '   ' }],
    ['an attempt to choose permissions', { isModerator: true }],
    ['an attempt to become administrator', { isAdmin: true }],
  ])('rejects %s', async (_case, change) => {
    const response = await postJson(harness(), '/auth/token/signup', {
      ...newCredentials(),
      ...change,
    });

    expect(response.status).toBe(400);
  });
});

describe('sign in', () => {
  it('accepts the right password, whatever the case of the e-mail', async () => {
    const { session, email, password } = await signUp(harness());

    const response = await postJson(harness(), '/auth/token/login', {
      email: ` ${email.toUpperCase()}`,
      password,
    });

    expect(response.status).toBe(200);
    const again = (await response.json()) as TokenSession;
    expect(again.user).toEqual(session.user);
    expect(again.refreshToken).not.toBe(session.refreshToken);
    expect((await me(again.accessToken)).status).toBe(200);
  });

  it('answers a wrong password and an unknown address in the same way', async () => {
    const { email } = await signUp(harness());

    const wrong = await postJson(harness(), '/auth/token/login', {
      email,
      password: 'senha-errada-123',
    });
    const unknown = await postJson(harness(), '/auth/token/login', {
      email: `ninguem-${randomUUID()}@example.test`,
      password: 'senha-errada-123',
    });

    expect([wrong.status, unknown.status]).toEqual([401, 401]);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  it('keeps passwords, tokens and addresses out of the request log', async () => {
    const { session, email, password } = await signUp(harness());
    await postJson(harness(), '/auth/token/login', { email, password });
    await postJson(harness(), '/auth/token/login', { email, password: 'senha-errada-123' });

    const written = JSON.stringify(api.logs);

    for (const secret of [password, email, session.accessToken, session.refreshToken]) {
      expect(written).not.toContain(secret);
    }
  });
});

describe('ministry isolation', () => {
  it('keeps a signed-in account away from a ministry it does not belong to', async () => {
    const owner = await signUp(harness());
    const outsider = await signUp(harness());
    const created = await api.request('/ministries', owner.session.accessToken, {
      body: { name: 'Coro fechado' },
    });
    assert.equal(created.status, 201);
    const { id } = (await created.json()) as { id: string };

    const read = await api.request(`/ministries/${id}`, outsider.session.accessToken);
    const events = await api.request(`/ministries/${id}/events`, outsider.session.accessToken);
    const mine = await api.request('/ministries', outsider.session.accessToken);

    expect([read.status, events.status]).toEqual([403, 403]);
    expect(groups(await mine.json())).toEqual([]);
  });
});
