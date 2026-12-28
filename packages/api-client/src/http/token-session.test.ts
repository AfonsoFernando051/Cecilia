import { describe, expect, it } from 'vitest';
import { BASE_URL, fakeServer, tokens, user } from './fake-server';
import { createTokenSessionApi, type SecretStore } from './token-session';

function memoryStore(initial: string | null = null) {
  let secret = initial;
  const store: SecretStore = {
    read: async () => secret,
    write: async (next) => {
      secret = next;
    },
    clear: async () => {
      secret = null;
    },
  };
  return { store, current: () => secret };
}

function setup(routes: Parameters<typeof fakeServer>[0], stored: string | null = null) {
  const server = fakeServer(routes);
  const secrets = memoryStore(stored);
  const newApp = () =>
    createTokenSessionApi({ baseUrl: BASE_URL, fetch: server.fetch, secrets: secrets.store });
  return { server, secrets, api: newApp(), restart: newApp };
}

const renewal = { status: 200, body: tokens('2') };
const me = { status: 200, body: user };
const refused = { status: 401, body: { message: 'Unauthorized' } };

describe('token session', () => {
  it('sends a public request without a session, and never ends one because of it', async () => {
    const { api, server } = setup({ 'GET /shared-setlists/c0de': refused });
    let ended = false;
    api.onEnded(() => {
      ended = true;
    });

    await expect(api.sendPublic('/shared-setlists/c0de')).resolves.toMatchObject({ status: 401 });

    expect(server.calls).toHaveLength(1);
    expect(server.calls[0]?.headers).not.toHaveProperty('authorization');
    expect(ended).toBe(false);
  });

  it('signs in, keeps only the refresh secret in the store and uses the access token', async () => {
    const { api, server, secrets } = setup({
      'POST /auth/token/login': { status: 200, body: { user, ...tokens('1') } },
      'GET /me': me,
    });

    await expect(api.signIn({ email: user.email, password: 'senha-longa' })).resolves.toEqual(user);
    await expect(api.me()).resolves.toEqual(user);

    expect(secrets.current()).toBe('refresh-1');
    expect(server.calls[0]?.body).toEqual({ email: user.email, password: 'senha-longa' });
    expect(server.calls[0]?.credentials).toBe('omit');
    expect(server.calls[1]?.headers.authorization).toBe('Bearer access-1');
  });

  it('sends only the fields of each request, whatever else the object carries', async () => {
    const { api, server } = setup({
      'POST /auth/token/login': { status: 200, body: { user, ...tokens('1') } },
      'POST /auth/token/signup': { status: 201, body: { user, ...tokens('2') } },
    });
    const form = {
      displayName: 'Pessoa Teste',
      email: user.email,
      password: 'senha-longa',
      confirmation: 'sobra',
    };

    await api.signIn(form);
    await api.signUp(form);

    expect(server.calls.map((call) => call.body)).toEqual([
      { email: user.email, password: 'senha-longa' },
      { displayName: 'Pessoa Teste', email: user.email, password: 'senha-longa' },
    ]);
  });

  it('signs up with the name, e-mail and password', async () => {
    const { api, server, secrets } = setup({
      'POST /auth/token/signup': { status: 201, body: { user, ...tokens('1') } },
    });
    const input = { displayName: 'Pessoa Teste', email: user.email, password: 'senha-longa' };

    await expect(api.signUp(input)).resolves.toEqual(user);

    expect(server.calls[0]?.body).toEqual(input);
    expect(secrets.current()).toBe('refresh-1');
  });

  it('is signed out without calling the server when nothing is stored', async () => {
    const { api, server } = setup({});

    await expect(api.me()).resolves.toBeNull();
    expect(server.calls).toEqual([]);
  });

  it('restores the session after the app restarts, storing the new secret', async () => {
    const { restart, server, secrets } = setup(
      { 'POST /auth/token/refresh': renewal, 'GET /me': me },
      'refresh-1',
    );

    await expect(restart().me()).resolves.toEqual(user);

    expect(server.calls[0]?.body).toEqual({ refreshToken: 'refresh-1' });
    expect(secrets.current()).toBe('refresh-2');
  });

  it('forgets a session the server ended', async () => {
    const { api, secrets } = setup({ 'POST /auth/token/refresh': refused }, 'refresh-1');

    await expect(api.me()).resolves.toBeNull();
    expect(secrets.current()).toBeNull();
  });

  it('renews an expired access token and repeats the request once', async () => {
    const { api, server } = setup(
      { 'POST /auth/token/refresh': renewal, 'GET /me': [me, refused, me] },
      'refresh-1',
    );
    await api.me();

    await expect(api.me()).resolves.toEqual(user);

    expect(server.routes()).toEqual([
      'POST /auth/token/refresh',
      'GET /me',
      'GET /me',
      'POST /auth/token/refresh',
      'GET /me',
    ]);
  });

  it('renews only once when several requests need it at the same time', async () => {
    const { api, server } = setup(
      { 'POST /auth/token/refresh': renewal, 'GET /me': me },
      'refresh-1',
    );

    await Promise.all([api.me(), api.me(), api.me()]);

    expect(server.routes().filter((route) => route.includes('refresh'))).toHaveLength(1);
  });

  it.each([
    ['there is no connection', null, 'network'],
    ['the server fails', { status: 500 }, 'server'],
    ['another request has just renewed', { status: 409 }, 'conflict'],
  ])('keeps the session and reports an error when %s', async (_case, reply, kind) => {
    const { api, server, secrets } = setup(
      reply ? { 'POST /auth/token/refresh': reply } : {},
      'refresh-1',
    );
    if (!reply) server.goOffline();

    await expect(api.me()).rejects.toMatchObject({ kind });
    expect(secrets.current()).toBe('refresh-1');
  });

  it('ends the session on the server and removes the secret on sign out', async () => {
    const { api, server, secrets } = setup(
      { 'POST /auth/token/logout': { status: 204 } },
      'refresh-1',
    );

    await api.signOut();

    expect(server.calls[0]?.body).toEqual({ refreshToken: 'refresh-1' });
    expect(secrets.current()).toBeNull();
    await expect(api.me()).resolves.toBeNull();
  });

  it('removes the secret from the device even when signing out without connection', async () => {
    const { api, server, secrets } = setup({}, 'refresh-1');
    server.goOffline();

    await api.signOut();

    expect(secrets.current()).toBeNull();
  });

  it('does not let a renewal in progress restore a session that is being signed out', async () => {
    const { api, secrets } = setup(
      {
        'POST /auth/token/refresh': renewal,
        'POST /auth/token/logout': { status: 204 },
        'GET /me': me,
      },
      'refresh-1',
    );

    await Promise.all([api.me(), api.signOut()]);

    expect(secrets.current()).toBeNull();
  });
});

describe('token session with Google', () => {
  it('exchanges the Google token for a session of its own', async () => {
    const { api, server, secrets } = setup({
      'POST /auth/token/google': { status: 200, body: { user, ...tokens('1') } },
      'GET /me': me,
    });

    await expect(api.signInWithGoogle('token-do-google')).resolves.toEqual(user);
    await expect(api.me()).resolves.toEqual(user);

    expect(server.calls[0]?.body).toEqual({ idToken: 'token-do-google' });
    expect(secrets.current()).toBe('refresh-1');
    expect(server.calls[1]?.headers.authorization).toBe('Bearer access-1');
  });

  it.each([
    [401, 'invalid_google_credential', 'unauthorized'],
    [409, 'email_in_use', 'conflict'],
    [503, 'google_sign_in_unavailable', 'server'],
  ])('keeps the code of a %i refusal and stores nothing', async (status, code, kind) => {
    const { api, secrets } = setup({
      'POST /auth/token/google': { status, body: { message: code } },
    });

    await expect(api.signInWithGoogle('x')).rejects.toMatchObject({ kind, message: code });

    expect(secrets.current()).toBeNull();
  });
});

describe('requests on behalf of the account, in the app', () => {
  const created = { status: 201, body: { id: 'm1' } };
  const renewalRefused = { status: 401, body: { message: 'session_ended' } };

  function watching(routes: Parameters<typeof fakeServer>[0], stored: string | null = 'refresh-1') {
    const context = setup(routes, stored);
    let ends = 0;
    context.api.onEnded(() => {
      ends += 1;
    });
    return { ...context, ends: () => ends };
  }

  it('renews first when the app has just opened, and sends the access token', async () => {
    const { api, server } = watching({
      'POST /auth/token/refresh': renewal,
      'POST /ministries': created,
    });

    const reply = await api.send('/ministries', { method: 'POST', body: { name: 'Coro' } });

    expect(reply).toEqual({ status: 201, body: { id: 'm1' } });
    expect(server.routes()).toEqual(['POST /auth/token/refresh', 'POST /ministries']);
    expect(server.calls[1]?.headers.authorization).toBe('Bearer access-2');
    expect(server.calls[1]?.body).toEqual({ name: 'Coro' });
  });

  it('renews an expired access once and repeats the request with its headers', async () => {
    const { api, server, ends } = watching({
      'POST /auth/token/refresh': [renewal, { status: 200, body: tokens('3') }],
      'PATCH /events/e1': [refused, { status: 200 }],
    });

    const reply = await api.send('/events/e1', {
      method: 'PATCH',
      body: {},
      headers: { 'if-match': '"2"' },
    });

    expect(reply.status).toBe(200);
    expect(server.calls.at(-1)?.headers).toMatchObject({
      authorization: 'Bearer access-3',
      'if-match': '"2"',
    });
    expect(ends()).toBe(0);
  });

  it('renews once for requests that arrive together', async () => {
    const { api, server } = watching({
      'POST /auth/token/refresh': renewal,
      'GET /ministries': { status: 200, body: [] },
    });

    await Promise.all([api.send('/ministries'), api.send('/ministries')]);

    expect(server.routes().filter((route) => route === 'POST /auth/token/refresh')).toHaveLength(1);
  });

  it('renews once when two requests find the same access expired', async () => {
    const { api, server } = watching({
      'GET /me': me,
      'POST /auth/token/refresh': [renewal, { status: 200, body: tokens('3') }],
      'GET /ministries': [refused, refused, { status: 200, body: [] }],
    });
    await api.me().catch(() => null);
    server.calls.length = 0;

    const replies = await Promise.all([api.send('/ministries'), api.send('/ministries')]);

    expect(replies.map((reply) => reply.status)).toEqual([200, 200]);
    expect(server.routes().filter((route) => route === 'POST /auth/token/refresh')).toHaveLength(1);
  });

  it('announces the end when the server refuses to renew', async () => {
    const { api, secrets, ends } = watching({ 'POST /auth/token/refresh': renewalRefused });

    const reply = await api.send('/ministries');

    expect(reply.status).toBe(401);
    expect(secrets.current()).toBeNull();
    expect(ends()).toBe(1);
  });

  it('announces the end when even a new access is refused', async () => {
    const { api, ends } = watching({
      'POST /auth/token/refresh': renewal,
      'GET /ministries': refused,
    });

    expect((await api.send('/ministries')).status).toBe(401);
    expect(ends()).toBe(1);
  });

  it('keeps a refusal of permission apart from the end of the session', async () => {
    const { api, ends } = watching({
      'POST /auth/token/refresh': renewal,
      'GET /ministries/m1': { status: 403 },
    });

    expect((await api.send('/ministries/m1')).status).toBe(403);
    expect(ends()).toBe(0);
  });

  it('does not announce an end when asking who is signed in', async () => {
    const { api, ends } = watching({ 'POST /auth/token/refresh': renewalRefused });

    await expect(api.me()).resolves.toBeNull();

    expect(ends()).toBe(0);
  });

  it('stops announcing to whoever cancelled the notice', async () => {
    const { api } = setup({ 'POST /auth/token/refresh': renewalRefused }, 'refresh-1');
    let ends = 0;
    api.onEnded(() => {
      ends += 1;
    })();

    await api.send('/ministries');

    expect(ends).toBe(0);
  });
});

describe('token session and account deletion (ADR-022)', () => {
  const scheduled = { status: 202, body: { purgeAfter: '2026-12-22T12:00:00.000Z' } };
  const deleted = { status: 401, body: { message: 'account_deleted' } };

  it('asks with the password and forgets the secrets of this device', async () => {
    const { api, server, secrets } = setup(
      { 'POST /auth/token/refresh': renewal, 'POST /me/deletion': scheduled },
      'refresh-1',
    );

    await expect(api.requestAccountDeletion('senha-longa')).resolves.toEqual({
      purgeAfter: '2026-12-22T12:00:00.000Z',
    });

    expect(server.calls.at(-1)?.body).toEqual({ password: 'senha-longa' });
    expect(secrets.current()).toBeNull();
  });

  it('sends no password for an account that has none', async () => {
    const { api, server } = setup(
      { 'POST /auth/token/refresh': renewal, 'POST /me/deletion': scheduled },
      'refresh-1',
    );

    await api.requestAccountDeletion();

    expect(server.calls.at(-1)?.body).toEqual({});
  });

  it('keeps the session when the server refuses the request', async () => {
    const { api, secrets } = setup(
      {
        'POST /auth/token/refresh': renewal,
        'POST /me/deletion': { status: 403, body: { message: 'invalid_password' } },
      },
      'refresh-1',
    );

    await expect(api.requestAccountDeletion('errada')).rejects.toMatchObject({
      kind: 'forbidden',
      message: 'invalid_password',
    });
    expect(secrets.current()).toBe('refresh-2');
  });

  it('announces that the account was deleted when the renewal says so', async () => {
    const { api } = setup({ 'POST /auth/token/refresh': deleted }, 'refresh-1');
    let announced = 0;
    api.onAccountDeleted?.(() => {
      announced += 1;
    });

    await expect(api.me()).resolves.toBeNull();

    expect(announced).toBe(1);
  });

  it('does not announce a deletion for a session that just ended', async () => {
    const { api } = setup({ 'POST /auth/token/refresh': refused }, 'refresh-1');
    let announced = 0;
    api.onAccountDeleted?.(() => {
      announced += 1;
    });

    await api.me();

    expect(announced).toBe(0);
  });
});

describe('token session linking Google (ADR-029)', () => {
  it('reads how the account signs in, on behalf of the account', async () => {
    const { api, server } = setup(
      {
        'POST /auth/token/refresh': renewal,
        'GET /me/sign-in-methods': { status: 200, body: { password: false, google: true } },
      },
      'refresh-1',
    );

    await expect(api.signInMethods()).resolves.toEqual({ password: false, google: true });
    expect(server.calls.at(-1)?.headers.authorization).toMatch(/^Bearer /);
  });

  it('links Google with the password, on behalf of the account', async () => {
    const { api, server } = setup(
      { 'POST /auth/token/refresh': renewal, 'POST /me/google': { status: 204 } },
      'refresh-1',
    );

    await api.linkGoogle({ idToken: 'token-do-google', password: 'senha-longa' });

    const call = server.calls.find((entry) => entry.route === 'POST /me/google');
    expect(call?.body).toEqual({ idToken: 'token-do-google', password: 'senha-longa' });
    expect(call?.headers.authorization).toMatch(/^Bearer /);
  });

  it('keeps the code of a refusal to link', async () => {
    const { api } = setup(
      {
        'POST /auth/token/refresh': renewal,
        'POST /me/google': { status: 409, body: { message: 'google_already_linked' } },
      },
      'refresh-1',
    );

    await expect(api.linkGoogle({ idToken: 'x', password: 'y' })).rejects.toMatchObject({
      kind: 'conflict',
      message: 'google_already_linked',
    });
  });

  it('creates the password of an account created with Google, confirmed by it (ADR-038)', async () => {
    const { api, server } = setup(
      { 'POST /auth/token/refresh': renewal, 'POST /me/password': { status: 204 } },
      'refresh-1',
    );

    await api.createPassword({ idToken: 'token-do-google', password: 'senha-longa' });

    const call = server.calls.find((entry) => entry.route === 'POST /me/password');
    expect(call?.body).toEqual({ idToken: 'token-do-google', password: 'senha-longa' });
    expect(call?.headers.authorization).toMatch(/^Bearer /);
  });
});
