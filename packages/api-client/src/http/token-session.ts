import type { User } from '@missa/domain';
import { isApiError } from '../errors';
import type { GoogleSessionApi, SessionApi } from '../ports';
import { signInBody, signUpBody } from './credentials';
import { createSender, expectStatus, type HttpOptions } from './http';
import { recoveryRequests } from './recovery';
import { parseTokens, parseUser, parseUserEnvelope } from './responses';

/** Onde o aplicativo guarda o segredo de renovação: o armazenamento seguro do sistema. */
export interface SecretStore {
  read(): Promise<string | null>;
  write(secret: string): Promise<void>;
  clear(): Promise<void>;
}

export interface TokenSessionOptions extends HttpOptions {
  readonly secrets: SecretStore;
}

/**
 * Sessão do aplicativo. Só o segredo de renovação é guardado; o token de acesso fica em
 * memória e é obtido de novo quando o app reabre ou quando vence.
 */
export function createTokenSessionApi(options: TokenSessionOptions): SessionApi & GoogleSessionApi {
  const send = createSender(options, 'omit');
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
    const reply = await send('/auth/token/refresh', { method: 'POST', body: { refreshToken } });
    if (reply.status === 401) {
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

  const readAccount = () =>
    send('/me', { headers: { authorization: `Bearer ${accessToken ?? ''}` } });

  const start = async (path: string, body: unknown, status: number): Promise<User> => {
    const reply = expectStatus(await send(path, { method: 'POST', body }), status);
    const user = parseUserEnvelope(reply.body);
    await keep(reply.body);
    return user;
  };

  /** Sem conexão, a sessão no servidor vence sozinha; o aparelho já a esqueceu. */
  const endOnServer = async (refreshToken: string) => {
    try {
      await send('/auth/token/logout', { method: 'POST', body: { refreshToken } });
    } catch (error) {
      if (!isApiError(error)) throw error;
    }
  };

  return {
    ...recoveryRequests(send),
    signIn: (input) => start('/auth/token/login', signInBody(input), 200),
    signUp: (input) => start('/auth/token/signup', signUpBody(input), 201),
    signInWithGoogle: (idToken) => start('/auth/token/google', { idToken }, 200),
    async me() {
      if (!accessToken && !(await renew())) return null;
      let reply = await readAccount();
      if (reply.status === 401) {
        accessToken = null;
        if (!(await renew())) return null;
        reply = await readAccount();
        if (reply.status === 401) return null;
      }
      return parseUser(expectStatus(reply, 200).body);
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
