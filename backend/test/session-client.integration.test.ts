/**
 * Os adaptadores HTTP dos aplicativos contra a API de verdade: confere o contrato dos dois
 * lados e que web e app usam a mesma identidade.
 */
import {
  createCookieSessionApi,
  createTokenSessionApi,
  type SecretStore,
} from '@missa/api-client/http';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startGoogle } from './google-fixtures';
import { startHarness, type Harness } from './harness';
import { resetTokenIn, waitForMail } from './mailbox';

let api: Harness;
let google: Awaited<ReturnType<typeof startGoogle>>;

beforeAll(async () => {
  google = await startGoogle();
  api = await startHarness({ google: google.settings });
}, 30_000);

afterAll(async () => {
  await api?.stop();
  await google?.stop();
});

const WEB = 'http://localhost:3000';

/** O que um navegador faz com cookies: guarda, respeita o caminho e envia `Origin`. */
function browser() {
  const jar = new Map<string, { value: string; path: string }>();

  const store = (line: string) => {
    const [pair = '', ...attributes] = line.split('; ');
    const split = pair.indexOf('=');
    const name = pair.slice(0, split);
    const value = pair.slice(split + 1);
    const path = attributes.find((item) => item.startsWith('Path='))?.slice(5) ?? '/';
    if (value) jar.set(name, { value, path });
    else jar.delete(name);
  };

  const fetch = async (url: string | URL | Request, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    const { pathname } = new URL(String(url));
    const cookie = [...jar]
      .filter(([, item]) => pathname.startsWith(item.path))
      .map(([name, item]) => `${name}=${item.value}`)
      .join('; ');
    if (cookie) headers.set('cookie', cookie);
    if ((init.method ?? 'GET') !== 'GET') headers.set('origin', WEB);
    const response = await globalThis.fetch(url, { ...init, headers });
    response.headers.getSetCookie().forEach(store);
    return response;
  };

  return {
    jar,
    session: createCookieSessionApi({
      baseUrl: api.baseUrl,
      fetch,
      readCsrfToken: () => jar.get('mm_csrf')?.value ?? null,
      runExclusive: (work) => work(),
    }),
  };
}

/** Um aparelho: o armazenamento seguro sobrevive a reiniciar o app. */
function device() {
  let secret: string | null = null;
  const secrets: SecretStore = {
    read: async () => secret,
    write: async (next) => {
      secret = next;
    },
    clear: async () => {
      secret = null;
    },
  };
  const openApp = () =>
    createTokenSessionApi({ baseUrl: api.baseUrl, fetch: globalThis.fetch, secrets });
  return { openApp, stored: () => secret };
}

const person = () => ({
  displayName: 'Pessoa Teste',
  email: `pessoa-${randomUUID()}@example.test`,
  password: 'senha-bem-longa',
});

describe('app session against the API', () => {
  it('signs up, survives a restart and ends on sign out', async () => {
    const phone = device();
    const input = person();

    const user = await phone.openApp().signUp(input);
    const first = phone.stored();
    const reopened = phone.openApp();

    await expect(reopened.me()).resolves.toEqual(user);
    expect(phone.stored()).not.toBe(first);

    await reopened.signOut();
    expect(phone.stored()).toBeNull();
    await expect(phone.openApp().me()).resolves.toBeNull();
  });

  it('reports wrong credentials and an e-mail already in use', async () => {
    const input = person();
    await device().openApp().signUp(input);
    const other = device().openApp();

    await expect(
      other.signIn({ email: input.email, password: 'senha-errada' }),
    ).rejects.toMatchObject({ kind: 'unauthorized' });
    await expect(other.signUp(input)).rejects.toMatchObject({ kind: 'conflict' });
  });
});

describe('app session with Google against the API', () => {
  it('survives a restart and ends on sign out, like the others', async () => {
    const phone = device();

    const user = await phone.openApp().signInWithGoogle(await google.idToken());
    const reopened = phone.openApp();
    await expect(reopened.me()).resolves.toEqual(user);
    await reopened.signOut();

    expect(phone.stored()).toBeNull();
    await expect(phone.openApp().me()).resolves.toBeNull();
  });

  it('reports an e-mail already in use with the code of the API', async () => {
    const input = person();
    await device().openApp().signUp(input);

    await expect(
      device()
        .openApp()
        .signInWithGoogle(await google.idToken({ email: input.email })),
    ).rejects.toMatchObject({ kind: 'conflict', message: 'email_in_use' });
  });
});

describe('web session against the API', () => {
  it('signs up, renews an expired access cookie and ends on sign out', async () => {
    const tab = browser();
    const user = await tab.session.signUp(person());
    await expect(tab.session.me()).resolves.toEqual(user);

    const before = tab.jar.get('mm_refresh')?.value;
    // O navegador descarta o cookie de acesso quando ele vence.
    tab.jar.delete('mm_access');

    await expect(tab.session.me()).resolves.toEqual(user);
    expect(tab.jar.get('mm_refresh')?.value).not.toBe(before);

    await tab.session.signOut();
    expect([...tab.jar.keys()]).toEqual([]);
    await expect(tab.session.me()).resolves.toBeNull();
  });
});

describe('one identity for web and app', () => {
  it('signs the same account in on both', async () => {
    const input = person();
    const tab = browser();
    const user = await tab.session.signUp(input);

    const onPhone = await device().openApp().signIn(input);

    expect(onPhone).toEqual(user);
  });

  it('ends both sessions when the password is reset', async () => {
    const input = person();
    const tab = browser();
    const phone = device();
    await tab.session.signUp(input);
    const app = phone.openApp();
    await app.signIn(input);

    await app.requestPasswordReset(input.email);
    const [message] = await waitForMail(api, input.email);
    await tab.session.resetPassword(resetTokenIn(message), 'senha-nova-bem-longa');

    await expect(tab.session.me()).resolves.toBeNull();
    await expect(phone.openApp().me()).resolves.toBeNull();
    expect(phone.stored()).toBeNull();
    await expect(
      phone.openApp().signIn({ email: input.email, password: 'senha-nova-bem-longa' }),
    ).resolves.toMatchObject({ email: input.email });
  });
});
