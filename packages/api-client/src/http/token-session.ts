import type { User } from '@missa/domain';
import { isApiError } from '../errors';
import { askAccountDeletion, saysAccountDeleted } from './account-deletion';
import type { SessionApi } from '../ports';
import { signInBody, signUpBody } from './credentials';
import { googleLinkRequests } from './google-link';
import {
  createSender,
  expectStatus,
  type AuthorizedRequests,
  type HttpOptions,
  type HttpReply,
  type Send,
} from './http';
import { recoveryRequests } from './recovery';
import { parseTokens, parseUser, parseUserEnvelope } from './responses';
import { sessionEnd } from './session-end';

/** Onde o aplicativo guarda o segredo de renovação: o armazenamento seguro do sistema. */
export interface SecretStore {
  read(): Promise<string | null>;
  write(secret: string): Promise<void>;
  clear(): Promise<void>;
}

/** Não há segredo para obter um acesso: nada é pedido ao servidor. */
const NO_SESSION: HttpReply = { status: 401, body: undefined };

export interface TokenSessionOptions extends HttpOptions {
  readonly secrets: SecretStore;
}

/**
 * Sessão do aplicativo. Só o segredo de renovação é guardado; o token de acesso fica em
 * memória e é obtido de novo quando o app reabre ou quando vence.
 */
export function createTokenSessionApi(
  options: TokenSessionOptions,
): SessionApi & AuthorizedRequests {
  const request = createSender(options, 'omit');
  const ending = sessionEnd();
  const deletion = sessionEnd();
  const { secrets } = options;
  let accessToken: string | null = null;
  let renewal: Promise<boolean> | null = null;

  const keep = async (body: unknown) => {
    const tokens = parseTokens(body);
    await secrets.write(tokens.refreshToken);
    accessToken = tokens.accessToken;
  };

  const forget = async () => {
    accessToken = null;
    await secrets.clear();
  };

  const exchange = async () => {
    const refreshToken = await secrets.read();
    if (!refreshToken) return false;
    const reply = await request('/auth/token/refresh', { method: 'POST', body: { refreshToken } });
    if (reply.status === 401) {
      if (saysAccountDeleted(reply)) deletion.announce();
      await forget();
      return false;
    }
    await keep(expectStatus(reply, 200).body);
    return true;
  };

  /** Uma renovação por vez: usar o mesmo segredo duas vezes seria tratado como cópia. */
  const renew = () => {
    renewal ??= exchange().finally(() => {
      renewal = null;
    });
    return renewal;
  };

  const withAccess: Send = (path, init = {}) =>
    request(path, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${accessToken ?? ''}` },
    });

  /** Obtém o acesso que falta ou venceu e repete o pedido uma vez. */
  const authorized: Send = async (path, init) => {
    if (!accessToken && !(await renew())) return NO_SESSION;
    const used = accessToken;
    const reply = await withAccess(path, init);
    if (reply.status !== 401) return reply;
    // Outro pedido pode já ter trocado o acesso enquanto este esperava a resposta.
    if (accessToken === used) accessToken = null;
    if (!accessToken && !(await renew())) return reply;
    return withAccess(path, init);
  };

  const sendForAccount: Send = async (path, init) => {
    const reply = await authorized(path, init);
    if (reply.status === 401) ending.announce();
    return reply;
  };

  const start = async (path: string, body: unknown, status: number): Promise<User> => {
    const reply = expectStatus(await request(path, { method: 'POST', body }), status);
    const user = parseUserEnvelope(reply.body);
    await keep(reply.body);
    return user;
  };

  /** Sem conexão, a sessão no servidor vence sozinha; o aparelho já a esqueceu. */
  const endOnServer = async (refreshToken: string) => {
    try {
      await request('/auth/token/logout', { method: 'POST', body: { refreshToken } });
    } catch (error) {
      if (!isApiError(error)) throw error;
    }
  };

  return {
    ...recoveryRequests(request),
    send: sendForAccount,
    sendPublic: request,
    onEnded: ending.onEnded,
    onAccountDeleted: deletion.onEnded,
    async requestAccountDeletion(password) {
      const scheduled = await askAccountDeletion(authorized, password);
      // O servidor já encerrou as sessões: o aparelho esquece os segredos.
      await forget();
      return scheduled;
    },
    signIn: (input) => start('/auth/token/login', signInBody(input), 200),
    signUp: (input) => start('/auth/token/signup', signUpBody(input), 201),
    signInWithGoogle: (idToken) => start('/auth/token/google', { idToken }, 200),
    ...googleLinkRequests(sendForAccount),
    async me() {
      // Sem aviso de fim: a própria resposta já diz que ninguém está conectado.
      const reply = await authorized('/me');
      return reply.status === 401 ? null : parseUser(expectStatus(reply, 200).body);
    },
    async signOut() {
      // Espera uma renovação em andamento, que gravaria um segredo depois da saída. A falha
      // dela já chega a quem a pediu.
      await renewal?.catch(() => false);
      const refreshToken = await secrets.read();
      await forget();
      if (refreshToken) await endOnServer(refreshToken);
    },
  };
}
