import { describe, expect, it } from 'vitest';
import { createCookieSessionApi } from './cookie-session';
import { BASE_URL, fakeServer, user } from './fake-server';

function setup(routes: Parameters<typeof fakeServer>[0], csrfToken: string | null = 'csrf-1') {
  const server = fakeServer(routes);
  let locked = 0;
  const api = createCookieSessionApi({
    baseUrl: BASE_URL,
    fetch: server.fetch,
    readCsrfToken: () => csrfToken,
    runExclusive: async (work) => {
      locked += 1;
      return work();
    },
  });
  return { server, api, lockedTimes: () => locked };
}

const me = { status: 200, body: user };
const refused = { status: 401 };

describe('cookie session', () => {
  it('signs in with cookies of the same origin', async () => {
    const { api, server } = setup({ 'POST /auth/cookie/login': { status: 200, body: { user } } });

    await expect(api.signIn({ email: user.email, password: 'senha-longa' })).resolves.toEqual(user);

    expect(server.calls[0]?.credentials).toBe('same-origin');
    expect(server.calls[0]?.headers['content-type']).toBe('application/json');
  });

  it('sends only the credentials, whatever else the form object carries', async () => {
    const { api, server } = setup({ 'POST /auth/cookie/login': { status: 200, body: { user } } });
    const form = { email: user.email, password: 'senha-longa', displayName: 'sobra' };

    await api.signIn(form);

    expect(server.calls[0]?.body).toEqual({ email: user.email, password: 'senha-longa' });
  });

  it('signs up', async () => {
    const { api } = setup({ 'POST /auth/cookie/signup': { status: 201, body: { user } } });

    await expect(
      api.signUp({ displayName: 'Pessoa Teste', email: user.email, password: 'senha-longa' }),
    ).resolves.toEqual(user);
  });

  it('reads the account of the cookie', async () => {
    const { api } = setup({ 'GET /me': me });

    await expect(api.me()).resolves.toEqual(user);
  });

  it('is signed out without trying to renew when there is no session cookie', async () => {
    const { api, server } = setup({ 'GET /me': refused }, null);

    await expect(api.me()).resolves.toBeNull();
    expect(server.routes()).toEqual(['GET /me']);
  });

  it('renews the cookies with the CSRF token when the access cookie expired', async () => {
    const { api, server, lockedTimes } = setup({
      'GET /me': [refused, refused, me],
      'POST /auth/cookie/refresh': { status: 204 },
    });

    await expect(api.me()).resolves.toEqual(user);

    const refresh = server.calls.find((call) => call.route === 'POST /auth/cookie/refresh');
    expect(refresh?.headers['x-csrf-token']).toBe('csrf-1');
    expect(lockedTimes()).toBe(1);
  });

  it('does not renew again when another tab has just done it', async () => {
    const { api, server } = setup({ 'GET /me': [refused, me] });

    await expect(api.me()).resolves.toEqual(user);

    expect(server.routes()).toEqual(['GET /me', 'GET /me', 'GET /me']);
  });

  it('is signed out when the server ended the session', async () => {
    const { api } = setup({ 'GET /me': refused, 'POST /auth/cookie/refresh': refused });

    await expect(api.me()).resolves.toBeNull();
  });

  it('reads the account again when the renewal was superseded', async () => {
    const { api } = setup({
      'GET /me': [refused, refused, me],
      'POST /auth/cookie/refresh': { status: 409 },
    });

    await expect(api.me()).resolves.toEqual(user);
  });

  it('reports a server failure instead of signing out', async () => {
    const { api } = setup({ 'GET /me': refused, 'POST /auth/cookie/refresh': { status: 500 } });

    await expect(api.me()).rejects.toMatchObject({ kind: 'server' });
  });

  it('signs out with the CSRF token', async () => {
    const { api, server } = setup({ 'POST /auth/cookie/logout': { status: 204 } });

    await api.signOut();

    expect(server.calls[0]?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('reports a sign out that did not reach the server, since the cookie remains', async () => {
    const { api, server } = setup({});
    server.goOffline();

    await expect(api.signOut()).rejects.toMatchObject({ kind: 'network' });
  });
});

describe('account requests', () => {
  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [409, 'conflict'],
    [400, 'validation'],
    [429, 'rate_limited'],
    [503, 'server'],
  ])('turns status %i into the %s error', async (status, kind) => {
    const { api } = setup({
      'POST /auth/cookie/login': { status, body: { message: 'codigo' } },
    });

    await expect(api.signIn({ email: user.email, password: 'x' })).rejects.toMatchObject({ kind });
  });

  it('refuses an answer that is not the expected account', async () => {
    const { api } = setup({ 'GET /me': { status: 200, body: { id: 1 } } });

    await expect(api.me()).rejects.toMatchObject({ kind: 'server' });
  });

  it('asks for the recovery e-mail', async () => {
    const { api, server } = setup({ 'POST /auth/password-reset': { status: 202 } });

    await api.requestPasswordReset(user.email);

    expect(server.calls[0]?.body).toEqual({ email: user.email });
  });

  it('sets the new password with the token of the link', async () => {
    const { api, server } = setup({ 'POST /auth/password-reset/confirm': { status: 204 } });

    await api.resetPassword('token-do-link', 'senha-nova-longa');

    expect(server.calls[0]?.body).toEqual({ token: 'token-do-link', password: 'senha-nova-longa' });
  });

  it('keeps the server code of a refused link', async () => {
    const { api } = setup({
      'POST /auth/password-reset/confirm': {
        status: 400,
        body: { message: 'invalid_reset_token' },
      },
    });

    await expect(api.resetPassword('velho', 'senha-nova-longa')).rejects.toMatchObject({
      kind: 'validation',
      message: 'invalid_reset_token',
    });
  });
});

describe('requests on behalf of the account, in the web', () => {
  function watching(routes: Parameters<typeof fakeServer>[0], csrfToken: string | null = 'csrf-1') {
    const context = setup(routes, csrfToken);
    let ends = 0;
    context.api.onEnded(() => {
      ends += 1;
    });
    return { ...context, ends: () => ends };
  }

  it('sends the cookies and, only when writing, the CSRF token', async () => {
    const { api, server } = watching({
      'GET /ministries': { status: 200, body: [] },
      'PUT /ministries/m1/roles/r1/capabilities': { status: 200 },
    });

    await api.send('/ministries');
    await api.send('/ministries/m1/roles/r1/capabilities', { method: 'PUT', body: {} });

    expect(server.calls.map((call) => call.credentials)).toEqual(['same-origin', 'same-origin']);
    expect(server.calls[0]?.headers['x-csrf-token']).toBeUndefined();
    expect(server.calls[1]?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('renews expired cookies and repeats the request', async () => {
    const { api, server, ends, lockedTimes } = watching({
      'POST /ministries': [refused, { status: 201, body: { id: 'm1' } }],
      'GET /me': refused,
      'POST /auth/cookie/refresh': { status: 204 },
    });

    const reply = await api.send('/ministries', { method: 'POST', body: { name: 'Coro' } });

    expect(reply.status).toBe(201);
    expect(server.routes()).toEqual([
      'POST /ministries',
      'GET /me',
      'POST /auth/cookie/refresh',
      'POST /ministries',
    ]);
    expect(lockedTimes()).toBe(1);
    expect(ends()).toBe(0);
  });

  it('announces the end when the server refuses to renew', async () => {
    const { api, ends } = watching({
      'GET /ministries': refused,
      'GET /me': refused,
      'POST /auth/cookie/refresh': refused,
    });

    expect((await api.send('/ministries')).status).toBe(401);
    expect(ends()).toBe(1);
  });

  it('announces the end without trying to renew when the session cookie is gone', async () => {
    const { api, server, ends } = watching({ 'GET /ministries': refused }, null);

    expect((await api.send('/ministries')).status).toBe(401);

    expect(server.routes()).toEqual(['GET /ministries']);
    expect(ends()).toBe(1);
  });

  it('does not announce an end to a visitor who asks who is signed in', async () => {
    const { api, ends } = watching({ 'GET /me': refused }, null);

    await expect(api.me()).resolves.toBeNull();

    expect(ends()).toBe(0);
  });
});

describe('cookie session and account deletion (ADR-022)', () => {
  const scheduled = { status: 202, body: { purgeAfter: '2026-12-22T12:00:00.000Z' } };

  it('asks with the password and the anti-CSRF token', async () => {
    const { api, server } = setup({ 'POST /me/deletion': scheduled });

    await expect(api.requestAccountDeletion('senha-longa')).resolves.toEqual({
      purgeAfter: '2026-12-22T12:00:00.000Z',
    });

    expect(server.calls[0]?.body).toEqual({ password: 'senha-longa' });
    expect(server.calls[0]?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it('reports a wrong password as the server answered it', async () => {
    const { api } = setup({
      'POST /me/deletion': { status: 403, body: { message: 'invalid_password' } },
    });

    await expect(api.requestAccountDeletion('errada')).rejects.toMatchObject({
      kind: 'forbidden',
      message: 'invalid_password',
    });
  });

  it('announces that the account was deleted when the renewal says so', async () => {
    const { api } = setup({
      'GET /me': refused,
      'POST /auth/cookie/refresh': { status: 401, body: { message: 'account_deleted' } },
    });
    let announced = 0;
    api.onAccountDeleted?.(() => {
      announced += 1;
    });

    await expect(api.me()).resolves.toBeNull();

    expect(announced).toBe(1);
  });
});

describe('cookie session with Google (ADR-029)', () => {
  it('exchanges the Google token for cookies of the same origin', async () => {
    const { api, server } = setup({ 'POST /auth/cookie/google': { status: 200, body: { user } } });

    await expect(api.signInWithGoogle('token-do-google')).resolves.toEqual(user);

    expect(server.calls[0]?.body).toEqual({ idToken: 'token-do-google' });
    expect(server.calls[0]?.credentials).toBe('same-origin');
  });

  it.each([
    [401, 'invalid_google_credential', 'unauthorized'],
    [409, 'email_in_use', 'conflict'],
    [503, 'google_sign_in_unavailable', 'server'],
  ])('keeps the code of a %i refusal', async (status, code, kind) => {
    const { api } = setup({ 'POST /auth/cookie/google': { status, body: { message: code } } });

    await expect(api.signInWithGoogle('x')).rejects.toMatchObject({ kind, message: code });
  });

  it('reads how the account signs in', async () => {
    const { api } = setup({
      'GET /me/sign-in-methods': { status: 200, body: { password: true, google: false } },
    });

    await expect(api.signInMethods()).resolves.toEqual({ password: true, google: false });
  });

  it('refuses an answer that does not say how the account signs in', async () => {
    const { api } = setup({ 'GET /me/sign-in-methods': { status: 200, body: { password: true } } });

    await expect(api.signInMethods()).rejects.toMatchObject({ kind: 'server' });
  });

  it('links Google with the password and the CSRF token', async () => {
    const { api, server } = setup({ 'POST /me/google': { status: 204 } });

    await api.linkGoogle({ idToken: 'token-do-google', password: 'senha-longa' });

    expect(server.calls[0]?.body).toEqual({ idToken: 'token-do-google', password: 'senha-longa' });
    expect(server.calls[0]?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it.each([
    [403, 'invalid_password', 'forbidden'],
    [403, 'invalid_google_credential', 'forbidden'],
    [409, 'google_already_linked', 'conflict'],
    [409, 'google_already_in_account', 'conflict'],
  ])('keeps the code of a %i refusal to link (%s)', async (status, code, kind) => {
    const { api } = setup({ 'POST /me/google': { status, body: { message: code } } });

    await expect(api.linkGoogle({ idToken: 'x', password: 'y' })).rejects.toMatchObject({
      kind,
      message: code,
    });
  });

  it('creates the password with the Google token and the CSRF token (ADR-038)', async () => {
    const { api, server } = setup({ 'POST /me/password': { status: 204 } });

    await api.createPassword({ idToken: 'token-do-google', password: 'senha-longa' });

    expect(server.calls[0]?.body).toEqual({ idToken: 'token-do-google', password: 'senha-longa' });
    expect(server.calls[0]?.headers['x-csrf-token']).toBe('csrf-1');
  });

  it.each([
    [403, 'other_google_account', 'forbidden'],
    [403, 'invalid_google_credential', 'forbidden'],
    [409, 'password_already_set', 'conflict'],
  ])('keeps the code of a %i refusal to create the password (%s)', async (status, code, kind) => {
    const { api } = setup({ 'POST /me/password': { status, body: { message: code } } });

    await expect(api.createPassword({ idToken: 'x', password: 'y' })).rejects.toMatchObject({
      kind,
      message: code,
    });
  });
});
