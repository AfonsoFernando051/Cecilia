/** Migração descrita no README: uma conta do emissor anterior passa a ter senha. */
import assert from 'node:assert/strict';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { postJson, type TokenSession } from './auth-fixtures';
import { startHarness, type Harness } from './harness';
import { resetTokenIn, waitForMail } from './mailbox';

let api: Harness;

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

const login = (email: string, password: string) =>
  postJson(api, '/auth/token/login', { email, password });

describe('an account from the previous identity provider', () => {
  it('keeps its ministries and permissions after setting a password by recovery', async () => {
    const email = 'conta-antiga@example.test';
    const before = await api.signToken('conta-antiga');
    const me = (await (await api.request('/me', before)).json()) as { id: string };
    const created = await api.request('/ministries', before, {
      body: { name: 'Coro antigo', community: '' },
    });
    assert.equal(created.status, 201);
    const ministries = await (await api.request('/ministries', before)).json();

    // O vínculo manual do README, depois de conferida a posse do e-mail.
    await api.database.query(
      `INSERT INTO user_credentials (user_id, email) SELECT id, lower(email)
       FROM users WHERE id = $1`,
      [me.id],
    );
    expect((await login(email, '')).status).toBe(401);
    expect((await login(email, 'qualquer-senha')).status).toBe(401);

    await postJson(api, '/auth/password-reset', { email });
    const [message] = await waitForMail(api, email);
    const confirmed = await postJson(api, '/auth/password-reset/confirm', {
      token: resetTokenIn(message),
      password: 'primeira-senha-propria',
    });
    expect(confirmed.status).toBe(204);

    const response = await login(email, 'primeira-senha-propria');
    expect(response.status).toBe(200);
    const session = (await response.json()) as TokenSession;
    expect(session.user.id).toBe(me.id);
    expect(await (await api.request('/ministries', session.accessToken)).json()).toEqual(
      ministries,
    );
  });
});
