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
