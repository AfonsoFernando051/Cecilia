import type { User } from '@missa/domain';
import type { SessionApi } from '../ports';
import { signInBody, signUpBody } from './credentials';
import { createSender, errorFrom, expectStatus, type HttpOptions } from './http';
import { recoveryRequests } from './recovery';
import { parseUser, parseUserEnvelope } from './responses';

export interface CookieSessionOptions extends HttpOptions {
  /** Valor do cookie anti-CSRF, que a página consegue ler; `null` sem sessão. */
  readonly readCsrfToken: () => string | null;
  /** Executa uma renovação por vez, também entre abas. */
  readonly runExclusive: <T>(work: () => Promise<T>) => Promise<T>;
}

const CSRF_HEADER = 'x-csrf-token';

/**
 * Sessão da web: os tokens ficam em cookies HttpOnly que o navegador envia sozinho, na
 * mesma origem. A página só lê o token anti-CSRF.
 */
export function createCookieSessionApi(options: CookieSessionOptions): SessionApi {
  const send = createSender(options, 'same-origin');

  const csrfHeaders = (): Record<string, string> => {
    const token = options.readCsrfToken();
    return token ? { [CSRF_HEADER]: token } : {};
  };

  /** `true` quando vale a pena repetir a requisição com os cookies atuais. */
  const renew = () =>
    options.runExclusive(async () => {
      // Outra aba pode ter renovado enquanto esta esperava a vez.
      if ((await send('/me')).status !== 401) return true;
      const reply = await send('/auth/cookie/refresh', { method: 'POST', headers: csrfHeaders() });
      // 409: outra requisição acabou de renovar, e os cookies dela já valem.
      if (reply.status === 204 || reply.status === 409) return true;
      if (reply.status === 401 || reply.status === 403) return false;
      throw errorFrom(reply);
    });

  const start = async (path: string, body: unknown, status: number): Promise<User> => {
    const reply = await send(path, { method: 'POST', body });
    return parseUserEnvelope(expectStatus(reply, status).body);
  };

  return {
    ...recoveryRequests(send),
    signIn: (input) => start('/auth/cookie/login', signInBody(input), 200),
    signUp: (input) => start('/auth/cookie/signup', signUpBody(input), 201),
    async me() {
      let reply = await send('/me');
      if (reply.status === 401) {
        // Sem o cookie anti-CSRF não há sessão a renovar.
        if (!options.readCsrfToken() || !(await renew())) return null;
        reply = await send('/me');
        if (reply.status === 401) return null;
      }
      return parseUser(expectStatus(reply, 200).body);
    },
    async signOut() {
      const reply = await send('/auth/cookie/logout', { method: 'POST', headers: csrfHeaders() });
      expectStatus(reply, 204);
    },
  };
}
