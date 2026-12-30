import type { User } from '@missa/domain';
import { isApiError } from '../errors';
import type { SessionApi } from '../ports';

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

export interface RememberIdentityOptions {
  /** Apaga as cópias offline da conta, quando ela foi excluída (ADR-022). */
  readonly eraseCopies?: (userId: string) => Promise<void>;
}

/**
 * Faz o aparelho lembrar quem é a conta (ADR-017). O servidor continua mandando: só quando ele
 * não responde, `me` devolve a conta lembrada. Se ele diz que ninguém entrou, ou encerra a
 * sessão, ou a pessoa sai, o que foi lembrado é apagado. Não guarda segredo algum: só o que a
 * tela mostra e a base de cópias que se abre. Se o aparelho falha ao apagar ou ao trocar a conta,
 * a anterior não volta enquanto o app estiver aberto.
 */
export function rememberIdentity<Session extends SessionApi>(
  session: Session,
  store: IdentityStore,
  { eraseCopies }: RememberIdentityOptions = {},
): Session {
  /** O aparelho guarda alguém que não pode voltar: não o apagou nem gravou outra conta por cima. */
  let distrusted = false;
  /** Última entrada ou saída: uma consulta feita antes dela não decide mais quem é a conta. */
  let lastChange: { readonly user: User | null } | null = null;
  let queue: Promise<unknown> = Promise.resolve();

  /** Uma operação do aparelho por vez: uma gravação lenta não termina depois de a pessoa sair. */
  const inOrder = <Result>(work: () => Promise<Result>): Promise<Result> => {
    const done = queue.then(work);
    queue = done.catch(() => undefined);
    return done;
  };

  const recall = () => (distrusted ? Promise.resolve(null) : tolerating(() => store.read(), null));
  const erase = async () => {
    distrusted = await tolerating(async () => {
      await store.clear();
      return false;
    }, true);
  };
  const save = async (user: User) => {
    try {
      await store.write(user);
      distrusted = false;
    } catch {
      // O registro antigo da mesma conta ainda serve; o de outra pessoa, não.
      if ((await recall())?.id !== user.id) await erase();
    }
  };

  const enter = async (user: User) => {
    lastChange = { user };
    await inOrder(() => save(user));
    return user;
  };
  const leave = () => {
    lastChange = { user: null };
    return inOrder(erase);
  };

  session.onAccountDeleted?.(() => {
    lastChange = { user: null };
    void inOrder(async () => {
      const remembered = await recall();
      await erase();
      if (remembered) await tolerating(async () => eraseCopies?.(remembered.id), undefined);
    });
  });

  return {
    ...session,
    signIn: async (input) => enter(await session.signIn(input)),
    signUp: async (input) => enter(await session.signUp(input)),
    signInWithGoogle: async (idToken) => enter(await session.signInWithGoogle(idToken)),
    async signOut() {
      await session.signOut();
      await leave();
    },
    async requestAccountDeletion(password) {
      const scheduled = await session.requestAccountDeletion(password);
      await leave();
      return scheduled;
    },
    async me() {
      const asked = lastChange;
      try {
        const user = await session.me();
        // A exclusão avisada durante a consulta termina de limpar antes da resposta.
        await inOrder(async () => {
          if (lastChange === asked) await (user ? save(user) : erase());
        });
        return lastChange === asked || !lastChange ? user : lastChange.user;
      } catch (error) {
        const remembered = isUnreachable(error) ? await inOrder(recall) : null;
        if (remembered) return remembered;
        throw error;
      }
    },
    onEnded: session.onEnded
      ? (listener) =>
          session.onEnded?.(() => {
            void leave().then(listener);
          }) ?? (() => undefined)
      : undefined,
  };
}
