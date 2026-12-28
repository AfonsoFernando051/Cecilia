import type { User } from '@missa/domain';
import type { SessionApi } from '../ports';
import { askAccountDeletion, saysAccountDeleted } from './account-deletion';
import { signInBody, signUpBody } from './credentials';
import { googleLinkRequests } from './google-link';
import {
  createSender,
  errorFrom,
  expectStatus,
  type AuthorizedRequests,
  type HttpOptions,
  type Send,
} from './http';
import { recoveryRequests } from './recovery';
import { parseUser, parseUserEnvelope } from './responses';
import { sessionEnd } from './session-end';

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
export function createCookieSessionApi(
  options: CookieSessionOptions,
): SessionApi & AuthorizedRequests {
  const request = createSender(options, 'same-origin');
  const ending = sessionEnd();
  const deletion = sessionEnd();

  const csrfHeaders = (): Record<string, string> => {
    const token = options.readCsrfToken();
    return token ? { [CSRF_HEADER]: token } : {};
  };

  /** `true` quando vale a pena repetir a requisição com os cookies atuais. */
  const renew = () =>
    options.runExclusive(async () => {
      // Outra aba pode ter renovado enquanto esta esperava a vez.
      if ((await request('/me')).status !== 401) return true;
      const reply = await request('/auth/cookie/refresh', {
        method: 'POST',
        headers: csrfHeaders(),
      });
      // 409: outra requisição acabou de renovar, e os cookies dela já valem.
      if (reply.status === 204 || reply.status === 409) return true;
      if (saysAccountDeleted(reply)) deletion.announce();
      if (reply.status === 401 || reply.status === 403) return false;
      throw errorFrom(reply);
    });

  /** Escritas levam o token anti-CSRF, lido a cada tentativa: a renovação pode trocá-lo. */
  const attempt: Send = (path, init = {}) =>
    request(
      path,
      (init.method ?? 'GET') === 'GET'
        ? init
        : { ...init, headers: { ...init.headers, ...csrfHeaders() } },
    );

  const authorized: Send = async (path, init) => {
    const reply = await attempt(path, init);
    // Sem o cookie anti-CSRF não há sessão a renovar.
    if (reply.status !== 401 || !options.readCsrfToken() || !(await renew())) return reply;
    return attempt(path, init);
  };

  const sendForAccount: Send = async (path, init) => {
    const reply = await authorized(path, init);
    if (reply.status === 401) ending.announce();
    return reply;
  };

  const start = async (path: string, body: unknown, status: number): Promise<User> => {
    const reply = await request(path, { method: 'POST', body });
    return parseUserEnvelope(expectStatus(reply, status).body);
  };

  return {
    ...recoveryRequests(request),
    send: sendForAccount,
    sendPublic: request,
    onEnded: ending.onEnded,
    onAccountDeleted: deletion.onEnded,
    requestAccountDeletion: (password) => askAccountDeletion(authorized, password),
    signIn: (input) => start('/auth/cookie/login', signInBody(input), 200),
    signUp: (input) => start('/auth/cookie/signup', signUpBody(input), 201),
    signInWithGoogle: (idToken) => start('/auth/cookie/google', { idToken }, 200),
    ...googleLinkRequests(sendForAccount),
    async me() {
      // Sem aviso de fim: a própria resposta já diz que ninguém está conectado.
      const reply = await authorized('/me');
      return reply.status === 401 ? null : parseUser(expectStatus(reply, 200).body);
    },
    async signOut() {
      const reply = await request('/auth/cookie/logout', {
        method: 'POST',
        headers: csrfHeaders(),
      });
      expectStatus(reply, 204);
    },
  };
}
