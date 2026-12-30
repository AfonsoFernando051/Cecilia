import type { IdentityStore } from '@missa/api-client/http';
import type { User } from '@missa/domain';
import * as SecureStore from 'expo-secure-store';

const KEY = 'missa.session.identity';
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

/** Identidades gravadas antes de haver administradores não trazem `isAdmin`. */
type StoredIdentity = Omit<User, 'isAdmin'> & { readonly isAdmin?: boolean };

function isIdentity(value: unknown): value is StoredIdentity {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    'displayName' in value &&
    typeof value.displayName === 'string' &&
    'email' in value &&
    typeof value.email === 'string' &&
    'isModerator' in value &&
    typeof value.isModerator === 'boolean' &&
    (!('isAdmin' in value) || typeof value.isAdmin === 'boolean')
  );
}

const identityOf = ({
  id,
  displayName,
  email,
  isModerator,
  isAdmin = false,
}: StoredIdentity): User => ({ id, displayName, email, isModerator, isAdmin });

/** Dados mínimos da conta, guardados em uma chave separada do segredo de renovação. */
export function createSecureIdentityStore(): IdentityStore {
  return {
    async read() {
      const stored = await SecureStore.getItemAsync(KEY, options);
      if (stored === null) return null;
      const value: unknown = JSON.parse(stored);
      return isIdentity(value) ? identityOf(value) : null;
    },
    write: (user) => SecureStore.setItemAsync(KEY, JSON.stringify(identityOf(user)), options),
    async clear() {
      try {
        await SecureStore.deleteItemAsync(KEY, options);
      } catch {
        // Quem recusa apagar ainda pode aceitar gravar por cima.
        await SecureStore.setItemAsync(KEY, 'null', options);
      }
    },
  };
}
