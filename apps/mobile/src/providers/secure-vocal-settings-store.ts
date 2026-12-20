import { readVocalSettings } from '@missa/domain';
import * as SecureStore from 'expo-secure-store';
import type { VocalSettingsStore } from '../features/vocal/vocal-settings';

const KEY = 'missa.vocal';

/**
 * As escolhas do Treino vocal não são segredo; usam o armazenamento seguro porque o app já o
 * inclui, como a aparência e o Lá do afinador. São do aparelho e ficam depois de sair da conta.
 */
export function createSecureVocalSettingsStore(): VocalSettingsStore {
  return {
    async read() {
      const stored = await SecureStore.getItemAsync(KEY);
      if (stored === null) return null;
      try {
        const value: unknown = JSON.parse(stored);
        return typeof value === 'object' && value !== null ? readVocalSettings(value) : null;
      } catch {
        return null;
      }
    },
    write: (settings) => SecureStore.setItemAsync(KEY, JSON.stringify(settings)),
  };
}
