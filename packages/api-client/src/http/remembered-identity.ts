import type { User } from '@missa/domain';
import { isApiError } from '../errors';
import type { GoogleSessionApi, SessionApi } from '../ports';

/** Onde o aparelho guarda quem é a conta, para reconhecê-la quando o servidor não responde. */
export interface IdentityStore {
  read(): Promise<User | null>;
  write(user: User): Promise<void>;
  clear(): Promise<void>;
}

/** Sem resposta do servidor: falta de rede ou servidor com defeito. Recusas não entram aqui. */
const isUnreachable = (error: unknown) =>
  isApiError(error) && (error.kind === 'network' || error.kind === 'server');

/** Guardar é um favor ao uso sem rede: se o aparelho não deixa, a sessão segue como está. */
async function tolerating<Result>(work: () => Promise<Result>, fallback: Result): Promise<Result> {
  try {
    return await work();
  } catch {
    return fallback;
  }
}

/**
 * Faz o aparelho lembrar quem é a conta (ADR-017). O servidor continua mandando: só quando ele
 * não responde, `me` devolve a conta lembrada. Se ele diz que ninguém entrou, ou encerra a
 * sessão, ou a pessoa sai, o que foi lembrado é apagado. Não guarda segredo algum: só o que a
 * tela mostra e a base de cópias que se abre.
 */
export function rememberIdentity<Session extends SessionApi>(
  session: Session,
  store: IdentityStore,
): Session {
  const remember = async (user: User) => {
    await tolerating(() => store.write(user), undefined);
    return user;
  };
  const forget = () => tolerating(() => store.clear(), undefined);
  const google = (session as Partial<GoogleSessionApi>).signInWithGoogle;

  return {
    ...session,
    signIn: async (input) => remember(await session.signIn(input)),
    signUp: async (input) => remember(await session.signUp(input)),
    ...(google
      ? { signInWithGoogle: async (idToken: string) => remember(await google(idToken)) }
      : {}),
    async signOut() {
      await session.signOut();
      await forget();
    },
    async me() {
      try {
        const user = await session.me();
        await (user ? remember(user) : forget());
        return user;
      } catch (error) {
        const remembered = isUnreachable(error) ? await tolerating(() => store.read(), null) : null;
        if (remembered) return remembered;
        throw error;
      }
    },
    onEnded: session.onEnded
      ? (listener) =>
          session.onEnded?.(() => {
            void forget().then(listener);
          }) ?? (() => undefined)
      : undefined,
  };
}
