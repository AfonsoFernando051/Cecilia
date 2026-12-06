import type { IdentityStore } from '@missa/api-client/http';
import type { User } from '@missa/domain';

const KEY = 'missa-identity';

/** Só o que a tela mostra e a base de cópias que se abre; o valor guardado pode ter sido alterado. */
function accountFrom(stored: string): User | null {
  try {
    const found: unknown = JSON.parse(stored);
    if (typeof found !== 'object' || found === null || Array.isArray(found)) return null;
    const { id, displayName, email, isModerator } = found as Record<string, unknown>;
    if (typeof id !== 'string' || id === '') return null;
    if (typeof displayName !== 'string' || typeof email !== 'string') return null;
    if (typeof isModerator !== 'boolean') return null;
    return { id, displayName, email, isModerator };
  } catch {
    return null;
  }
}

/**
 * Quem é a conta, no `localStorage` deste navegador (ADR-017). Nada de segredo: sem sessão
 * válida o servidor não entrega dado algum. O armazenamento só é tocado ao usar, no navegador.
 */
export function createLocalIdentityStore(): IdentityStore {
  return {
    read: async () => {
      const stored = localStorage.getItem(KEY);
      return stored === null ? null : accountFrom(stored);
    },
    write: async (user) => localStorage.setItem(KEY, JSON.stringify(user)),
    clear: async () => localStorage.removeItem(KEY),
  };
}
