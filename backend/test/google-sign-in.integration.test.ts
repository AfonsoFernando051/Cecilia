/** Entrada com Google (ADR-012): o app envia o token de identidade e recebe a sessão própria. */
import { DISPLAY_NAME_MAX_LENGTH } from '@missa/domain';
import { generateKeyPair, SignJWT } from 'jose';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_ATTEMPT_LIMITS } from '../src/identity/application/attempt-limiter';
import { newCredentials, postJson, signUp, type TokenSession } from './auth-fixtures';
import { enterWithGoogle, GOOGLE_CLIENT_ID, googleEmail, startGoogle } from './google-fixtures';
import { startHarness, type Harness } from './harness';
import { resetTokenIn, waitForMail } from './mailbox';

let google: Awaited<ReturnType<typeof startGoogle>>;
let api: Harness;

beforeAll(async () => {
  google = await startGoogle();
  api = await startHarness({ google: google.settings });
}, 30_000);

afterAll(async () => {
  await api?.stop();
  await google?.stop();
});

const enter = (idToken: string) => enterWithGoogle(api, { idToken });

async function entered(idToken: string) {
  const response = await enter(idToken);
  expect(response.status).toBe(200);
  return (await response.json()) as TokenSession;
}

async function refusal(response: Response) {
  return [response.status, ((await response.json()) as { message?: string }).message];
}

const accountsWith = async (email: string) => {
  const { rows } = await api.database.query<{ id: string }>(
    'SELECT id FROM users WHERE lower(email) = lower($1)',
    [email],
  );
  return rows.map((row) => row.id);
};

describe('first access with Google', () => {
  it('creates the account without a password and opens a session of its own', async () => {
    const subject = randomUUID();
    const email = googleEmail();

    const response = await enter(await google.idToken({ email }, { subject }));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const session = (await response.json()) as TokenSession;
    expect(session).toEqual({
      user: {
        id: expect.any(String),
        displayName: 'Pessoa Google',
        email,
        isModerator: false,
        isAdmin: false,
      },
      accessToken: expect.any(String),
      refreshToken: expect.any(String),
      expiresIn: 900,
    });
    expect(await (await api.request('/me', session.accessToken)).json()).toEqual(session.user);
    const { rows } = await api.database.query(
      `SELECT auth_issuer AS issuer, auth_subject AS subject, password_hash AS "passwordHash"
       FROM users JOIN user_credentials credential ON credential.user_id = users.id
       WHERE users.id = $1`,
      [session.user.id],
    );
    expect(rows).toEqual([{ issuer: 'https://accounts.google.com', subject, passwordHash: null }]);
  });

  it('normalizes the e-mail and fills in the name when Google sends none', async () => {
    const local = `Maria.${randomUUID().slice(0, 8)}`;

    const { user } = await entered(
      await google.idToken({ email: `${local}@Example.test`, name: undefined }),
    );

    expect(user.email).toBe(`${local.toLowerCase()}@example.test`);
    expect(user.displayName).toBe(local.toLowerCase());
  });

  it('shortens a name longer than the account accepts', async () => {
    const { user } = await entered(await google.idToken({ name: ` ${'a'.repeat(300)} ` }));

    expect(user.displayName).toBe('a'.repeat(DISPLAY_NAME_MAX_LENGTH));
  });

  it('accepts the two spellings of the Google issuer', async () => {
    const session = await entered(await google.idToken({}, { issuer: 'accounts.google.com' }));

    expect(session.user.id).toEqual(expect.any(String));
  });
});

describe('returning with Google', () => {
  it('finds the same account by the subject, even if Google changed name and e-mail', async () => {
    const subject = randomUUID();
    const first = await entered(await google.idToken({}, { subject }));

    const again = await entered(
      await google.idToken({ email: googleEmail(), name: 'Outro nome' }, { subject }),
    );

    expect(again.user).toEqual(first.user);
    expect(again.refreshToken).not.toBe(first.refreshToken);
  });
});

describe('simultaneous accesses', () => {
  it('creates one account when the same Google account arrives many times at once', async () => {
    const idToken = await google.idToken({ email: googleEmail() }, { subject: randomUUID() });

    const sessions = await Promise.all(Array.from({ length: 8 }, () => entered(idToken)));

    expect(new Set(sessions.map((session) => session.user.id)).size).toBe(1);
  });

  it('gives an e-mail to only one of Google and password sign-up', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const input = newCredentials();

      const responses = await Promise.all([
        enter(await google.idToken({ email: input.email })),
        postJson(api, '/auth/token/signup', input),
      ]);

      const statuses = responses.map((response) => response.status);
      expect(statuses.filter((status) => status === 409)).toHaveLength(1);
      expect(await accountsWith(input.email)).toHaveLength(1);
    }
  });

  it('gives an e-mail to only one of two different Google accounts', async () => {
    const email = googleEmail();

    const responses = await Promise.all([
      enter(await google.idToken({ email })),
      enter(await google.idToken({ email })),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([200, 409]);
    expect(await accountsWith(email)).toHaveLength(1);
  });
});

describe('e-mail of an account without this Google link', () => {
  it('points to the existing access method instead of linking the accounts', async () => {
    const { email, password, session } = await signUp(api);

    const response = await enter(await google.idToken({ email: email.toUpperCase() }));

    expect(await refusal(response)).toEqual([409, 'email_in_use']);
    expect(await accountsWith(email)).toEqual([session.user.id]);
    expect((await postJson(api, '/auth/token/login', { email, password })).status).toBe(200);
  });

  it('also protects an account of the former provider, which has no credential', async () => {
    const email = googleEmail();
    await api.database.query(
      `INSERT INTO users (auth_issuer, auth_subject, email, display_name)
       VALUES ('https://emissor-antigo.example.test', $1, $2, 'Conta antiga')`,
      [randomUUID(), email.toUpperCase()],
    );

    const response = await enter(await google.idToken({ email }));

    expect(await refusal(response)).toEqual([409, 'email_in_use']);
    expect(await accountsWith(email)).toHaveLength(1);
  });

  it('does not hand an account to another Google account with the same e-mail', async () => {
    const email = googleEmail();
    await entered(await google.idToken({ email }));

    const response = await enter(await google.idToken({ email }));

    expect(await refusal(response)).toEqual([409, 'email_in_use']);
  });
});

describe('credentials that are refused', () => {
  const foreignKey = async () => (await generateKeyPair('RS256')).privateKey;

  const cases: ReadonlyArray<[string, (email: string) => Promise<string>]> = [
    [
      'signed by another key',
      async (email) => google.idToken({ email }, { key: await foreignKey() }),
    ],
    [
      'from another issuer',
      (email) => google.idToken({ email }, { issuer: 'https://accounts.example.test' }),
    ],
    [
      'for another app',
      (email) => google.idToken({ email }, { audience: 'outro.apps.googleusercontent.com' }),
    ],
    ['expired', (email) => google.idToken({ email }, { expiration: '-1m' })],
    ['with an unverified e-mail', (email) => google.idToken({ email, email_verified: false })],
    [
      'without saying the e-mail was verified',
      (email) => google.idToken({ email, email_verified: undefined }),
    ],
    ['without an e-mail', () => google.idToken({ email: undefined })],
    ['with something that is not an e-mail', () => google.idToken({ email: 'sem-arroba' })],
    ['without a subject', (email) => google.idToken({ email }, { subject: null })],
    [
      'signed with a shared secret',
      (email) =>
        new SignJWT({ email, email_verified: true })
          .setProtectedHeader({ alg: 'HS256' })
          .setIssuer('https://accounts.google.com')
          .setAudience(GOOGLE_CLIENT_ID)
          .setSubject(randomUUID())
          .setExpirationTime('5m')
          .sign(new TextEncoder().encode(GOOGLE_CLIENT_ID.padEnd(40, '.'))),
    ],
    ['that is not a token', async () => 'nao-e-um-token'],
  ];

  it.each(cases)('refuses a token %s and creates nothing', async (_, build) => {
    const email = googleEmail();

    const response = await enter(await build(email));

    expect(await refusal(response)).toEqual([401, 'invalid_google_credential']);
    expect(await accountsWith(email)).toEqual([]);
  });

  it.each([{}, { idToken: '' }, { idToken: 'x', email: 'outra@example.test' }])(
    'refuses the body %j',
    async (body) => {
      expect((await enterWithGoogle(api, body)).status).toBe(400);
    },
  );
});

describe('the session opened with Google', () => {
  const refresh = (refreshToken: string) => postJson(api, '/auth/token/refresh', { refreshToken });

  it('renews with rotation and ends on logout', async () => {
    const session = await entered(await google.idToken());

    const renewed = (await (await refresh(session.refreshToken)).json()) as TokenSession;
    expect(renewed.refreshToken).not.toBe(session.refreshToken);
    expect((await api.request('/me', renewed.accessToken)).status).toBe(200);
    const logout = await postJson(api, '/auth/token/logout', {
      refreshToken: renewed.refreshToken,
    });

    expect(logout.status).toBe(204);
    expect((await api.request('/me', renewed.accessToken)).status).toBe(401);
    expect((await refresh(renewed.refreshToken)).status).toBe(401);
  });

  it('keeps password sign-up and sign-in away until a password is set by recovery', async () => {
    const subject = randomUUID();
    const email = googleEmail();
    const { user } = await entered(await google.idToken({ email }, { subject }));
    const password = 'senha-definida-depois';

    const signup = await postJson(api, '/auth/token/signup', { ...newCredentials(), email });
    expect(await refusal(signup)).toEqual([409, 'email_in_use']);
    const early = await postJson(api, '/auth/token/login', { email, password });
    expect(await refusal(early)).toEqual([401, 'invalid_credentials']);

    await postJson(api, '/auth/password-reset', { email });
    const [message] = await waitForMail(api, email);
    const confirm = await postJson(api, '/auth/password-reset/confirm', {
      token: resetTokenIn(message),
      password,
    });
    expect(confirm.status).toBe(204);

    const login = await postJson(api, '/auth/token/login', { email, password });
    expect(((await login.json()) as TokenSession).user.id).toBe(user.id);
    expect((await entered(await google.idToken({ email }, { subject }))).user.id).toBe(user.id);
  });
});

describe('records', () => {
  it('keeps the Google token and the e-mail out of the request log', async () => {
    const email = googleEmail();
    const idToken = await google.idToken({ email });
    await entered(idToken);

    await expect.poll(() => api.logs.some((entry) => entry.route.endsWith('/google'))).toBe(true);
    const written = JSON.stringify(api.logs);
    expect(written).not.toContain(idToken.split('.')[2]);
    expect(written).not.toContain(email);
  });
});

describe('when Google sign-in cannot work', () => {
  const unavailable = [503, 'google_sign_in_unavailable'];

  async function withHarness(
    overrides: Parameters<typeof startHarness>[0],
    work: (harness: Harness) => Promise<void>,
  ) {
    const other = await startHarness(overrides);
    try {
      await work(other);
    } finally {
      await other.stop();
    }
  }

  it('says it is unavailable while the client ID is not configured', async () => {
    await withHarness({}, async (other) => {
      const response = await enterWithGoogle(other, { idToken: await google.idToken() });

      expect(await refusal(response)).toEqual(unavailable);
    });
  }, 30_000);

  it('does not call a token invalid when the Google keys cannot be fetched', async () => {
    const unreachable = { clientId: GOOGLE_CLIENT_ID, jwksUrl: 'http://127.0.0.1:1/certs' };
    await withHarness({ google: unreachable }, async (other) => {
      const response = await enterWithGoogle(other, { idToken: await google.idToken() });

      expect(await refusal(response)).toEqual(unavailable);
    });
  }, 30_000);

  it('limits attempts from the same address', async () => {
    const attemptLimits = {
      ...DEFAULT_ATTEMPT_LIMITS,
      signInByAddress: { attempts: 2, windowSeconds: 60 },
    };
    await withHarness({ google: google.settings, attemptLimits }, async (other) => {
      const body = { idToken: 'nao-e-um-token' };
      const first = await enterWithGoogle(other, body);
      const second = await enterWithGoogle(other, body);
      const third = await enterWithGoogle(other, body);

      expect([first.status, second.status, third.status]).toEqual([401, 401, 429]);
      expect(Number(third.headers.get('retry-after'))).toBeGreaterThan(0);
    });
  }, 30_000);
});
