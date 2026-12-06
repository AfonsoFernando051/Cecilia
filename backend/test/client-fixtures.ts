/** Os adaptadores HTTP dos apps, ligados à API do teste como num navegador e num aparelho. */
import {
  createCookieSessionApi,
  createTokenSessionApi,
  type SecretStore,
} from '@missa/api-client/http';
import { randomUUID } from 'node:crypto';
import type { Harness } from './harness';

const WEB = 'http://localhost:3000';

export const person = () => ({
  displayName: 'Pessoa Teste',
  email: `pessoa-${randomUUID()}@example.test`,
  password: 'senha-bem-longa',
});

/** `harness` é lido a cada uso: nasce no `beforeAll`. */
export function clientFixtures(harness: () => Harness) {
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
        baseUrl: harness().baseUrl,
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
      createTokenSessionApi({ baseUrl: harness().baseUrl, fetch: globalThis.fetch, secrets });
    return { openApp, stored: () => secret };
  }

  return { browser, device };
}
