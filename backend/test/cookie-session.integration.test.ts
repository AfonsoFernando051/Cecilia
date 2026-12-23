import type { User } from '@missa/domain';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { newCredentials, signUp } from './auth-fixtures';
import { startHarness, type Harness } from './harness';

let api: Harness;
const WEB = 'http://localhost:3000';

beforeAll(async () => {
  api = await startHarness();
}, 30_000);

afterAll(async () => {
  await api?.stop();
});

interface ReceivedCookie {
  readonly value: string;
  readonly attributes: readonly string[];
}

const cookiesOf = (response: Response) =>
  new Map<string, ReceivedCookie>(
    response.headers.getSetCookie().map((line) => {
      const [pair = '', ...attributes] = line.split('; ');
      const split = pair.indexOf('=');
      return [pair.slice(0, split), { value: pair.slice(split + 1), attributes }];
    }),
  );

/** O que o navegador guardaria e a página consegue ler. */
interface Browser {
  readonly access: string;
  readonly refresh: string;
  readonly csrf: string;
}

function browserOf(response: Response): Browser {
  const received = cookiesOf(response);
  const value = (name: string) => {
    const cookie = received.get(name);
    if (!cookie) throw new Error(`Cookie ausente: ${name}`);
    return cookie.value;
  };
  return { access: value('mm_access'), refresh: value('mm_refresh'), csrf: value('mm_csrf') };
}

interface CallOptions {
  readonly browser?: Browser;
  readonly method?: 'GET' | 'POST';
  readonly body?: Record<string, unknown>;
  /** `null` omite o cabeçalho. */
  readonly origin?: string | null;
  readonly csrf?: string | null;
}

function call(path: string, options: CallOptions = {}) {
  const { browser, method = 'POST', body, origin = WEB } = options;
  const csrf = options.csrf === undefined ? browser?.csrf : options.csrf;
  const headers: Record<string, string> = {};
  if (origin) headers.origin = origin;
  if (csrf) headers['x-csrf-token'] = csrf;
  if (browser) {
    headers.cookie = `mm_access=${browser.access}; mm_refresh=${browser.refresh}; mm_csrf=${browser.csrf}`;
  }
  return api.request(path, undefined, { method, headers, ...(body ? { body } : {}) });
}

async function signedUpBrowser() {
  const credentials = newCredentials();
  const response = await call('/auth/cookie/signup', { body: credentials });
  expect(response.status).toBe(201);
  const { user } = (await response.json()) as { user: User };
  return { ...credentials, user, browser: browserOf(response) };
}

const meStatus = async (browser: Browser) =>
  (await call('/me', { browser, method: 'GET', origin: null, csrf: null })).status;

const createMinistry = (browser: Browser, change: Partial<CallOptions> = {}) =>
  call('/ministries', { browser, body: { name: 'Coro' }, ...change });

describe('cookie session', () => {
  it('sets HttpOnly session cookies and never puts the tokens in the body', async () => {
    const response = await call('/auth/cookie/signup', { body: newCredentials() });

    expect(response.status).toBe(201);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(Object.keys((await response.json()) as object)).toEqual(['user']);
    const cookies = cookiesOf(response);
    expect(cookies.get('mm_access')?.attributes).toEqual(
      expect.arrayContaining(['Max-Age=900', 'Path=/api/v1', 'HttpOnly', 'SameSite=Strict']),
    );
    expect(cookies.get('mm_refresh')?.attributes).toEqual(
      expect.arrayContaining([
        'Max-Age=2592000',
        'Path=/api/v1/auth/cookie',
        'HttpOnly',
        'SameSite=Strict',
      ]),
    );
    // A página precisa ler o token anti-CSRF para devolvê-lo no cabeçalho.
    expect(cookies.get('mm_csrf')?.attributes).toEqual(
      expect.arrayContaining(['Path=/', 'SameSite=Strict']),
    );
    expect(cookies.get('mm_csrf')?.attributes).not.toContain('HttpOnly');
  });

  it('identifies the account by the access cookie, also after signing in again', async () => {
    const { email, password, user } = await signedUpBrowser();

    const response = await call('/auth/cookie/login', { body: { email, password } });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user });
    const me = await call('/me', { browser: browserOf(response), method: 'GET', origin: null });
    expect(await me.json()).toEqual(user);
  });

  it('refuses sign-up and sign-in posted from another site, without setting cookies', async () => {
    const { email, password } = await signedUpBrowser();

    const attempts = await Promise.all([
      call('/auth/cookie/login', { body: { email, password }, origin: 'https://evil.test' }),
      call('/auth/cookie/login', { body: { email, password }, origin: null }),
      call('/auth/cookie/signup', { body: newCredentials(), origin: 'https://evil.test' }),
    ]);

    expect(attempts.map((response) => response.status)).toEqual([403, 403, 403]);
    expect(attempts.flatMap((response) => response.headers.getSetCookie())).toEqual([]);
  });
});

describe('CSRF protection', () => {
  it('requires the CSRF token of this session to write with the cookie', async () => {
    const { browser } = await signedUpBrowser();
    const other = await signedUpBrowser();

    const statuses = [
      (await createMinistry(browser, { csrf: null })).status,
      (await createMinistry(browser, { csrf: 'inventado' })).status,
      (await createMinistry(browser, { csrf: other.browser.csrf })).status,
    ];

    expect(statuses).toEqual([403, 403, 403]);
    expect((await createMinistry(browser)).status).toBe(201);
  });

  it('refuses a write from another origin even with the right token', async () => {
    const { browser } = await signedUpBrowser();

    expect((await createMinistry(browser, { origin: 'https://evil.test' })).status).toBe(403);
    expect((await createMinistry(browser, { origin: null })).status).toBe(403);
  });

  it('still refuses a ministry the account does not belong to', async () => {
    const owner = await signUp(api);
    const created = await api.request('/ministries', owner.session.accessToken, {
      body: { name: 'Coro fechado' },
    });
    const { id } = (await created.json()) as { id: string };
    const { browser } = await signedUpBrowser();

    const read = await call(`/ministries/${id}`, { browser, method: 'GET' });

    expect(read.status).toBe(403);
  });
});

describe('renewal by cookie', () => {
  it('sets new cookies and keeps the CSRF token of the session', async () => {
    const { browser } = await signedUpBrowser();

    const response = await call('/auth/cookie/refresh', { browser });

    expect(response.status).toBe(204);
    const renewed = browserOf(response);
    expect(renewed.refresh).not.toBe(browser.refresh);
    expect(renewed.csrf).toBe(browser.csrf);
    expect(await meStatus(renewed)).toBe(200);
  });

  it('requires the CSRF token and an allowed origin, without consuming the secret', async () => {
    const { browser } = await signedUpBrowser();

    expect((await call('/auth/cookie/refresh', { browser, csrf: null })).status).toBe(403);
    expect(
      (await call('/auth/cookie/refresh', { browser, origin: 'https://evil.test' })).status,
    ).toBe(403);
    expect((await call('/auth/cookie/refresh', { browser })).status).toBe(204);
  });

  it('answers 401 without a refresh cookie', async () => {
    expect((await call('/auth/cookie/refresh')).status).toBe(401);
  });

  it('answers 401 and discards the cookies of an ended session', async () => {
    const { browser, user } = await signedUpBrowser();
    await api.database.query(
      `UPDATE auth_sessions SET revoked_at = now(), revoked_reason = 'password-reset'
       WHERE user_id = $1`,
      [user.id],
    );

    const response = await call('/auth/cookie/refresh', { browser });

    expect(response.status).toBe(401);
    expect([...cookiesOf(response).keys()].sort()).toEqual(['mm_access', 'mm_csrf', 'mm_refresh']);
    expect([...cookiesOf(response).values()].map((cookie) => cookie.value)).toEqual(['', '', '']);
  });
});

describe('signing in over a session of this browser (BR45)', () => {
  it('ends the session the browser had, which would keep receiving its reminders', async () => {
    const first = await signedUpBrowser();
    const second = newCredentials();
    await call('/auth/cookie/signup', { body: second });

    const response = await call('/auth/cookie/login', {
      browser: first.browser,
      body: { email: second.email, password: second.password },
    });

    expect(response.status).toBe(200);
    expect(await meStatus(first.browser)).toBe(401);
    expect(await meStatus(browserOf(response))).toBe(200);
  });

  it('ends it as well when the person signs up for another account', async () => {
    const { browser } = await signedUpBrowser();

    const response = await call('/auth/cookie/signup', { browser, body: newCredentials() });

    expect(response.status).toBe(201);
    expect(await meStatus(browser)).toBe(401);
    expect(await meStatus(browserOf(response))).toBe(200);
  });

  it('keeps it when the sign-in is refused', async () => {
    const { browser, email } = await signedUpBrowser();

    const response = await call('/auth/cookie/login', {
      browser,
      body: { email, password: 'senha-errada-123' },
    });

    expect(response.status).toBe(401);
    expect(await meStatus(browser)).toBe(200);
  });
});

describe('logout by cookie', () => {
  it('ends the session and discards the cookies', async () => {
    const { browser } = await signedUpBrowser();

    const response = await call('/auth/cookie/logout', { browser });

    expect(response.status).toBe(204);
    expect([...cookiesOf(response).values()].map((cookie) => cookie.value)).toEqual(['', '', '']);
    // Mesmo uma cópia dos cookies antigos deixa de servir.
    expect(await meStatus(browser)).toBe(401);
    expect((await call('/auth/cookie/refresh', { browser })).status).toBe(401);
  });

  it('requires the CSRF token and an allowed origin', async () => {
    const { browser } = await signedUpBrowser();

    expect((await call('/auth/cookie/logout', { browser, csrf: null })).status).toBe(403);
    expect(
      (await call('/auth/cookie/logout', { browser, origin: 'https://evil.test' })).status,
    ).toBe(403);
    expect(await meStatus(browser)).toBe(200);
  });

  it('succeeds without a session cookie', async () => {
    expect((await call('/auth/cookie/logout')).status).toBe(204);
  });
});
