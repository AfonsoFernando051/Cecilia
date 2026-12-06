import type { SecretStore } from '@missa/api-client/http';
import * as SecureStore from 'expo-secure-store';

const REFRESH_KEY = 'missa.session.refresh';

/** Segredo de renovação no Keychain (iOS) ou Keystore (Android), sem ir para backup. */
export function createSecureSecretStore(): SecretStore {
  const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
  return {
    read: () => SecureStore.getItemAsync(REFRESH_KEY, options),
    write: (secret) => SecureStore.setItemAsync(REFRESH_KEY, secret, options),
    clear: () => SecureStore.deleteItemAsync(REFRESH_KEY, options),
  };
}
