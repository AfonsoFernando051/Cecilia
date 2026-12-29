import { isReadingInstrument, type ReadingInstrumentStore } from '@missa/app-core';
import * as SecureStore from 'expo-secure-store';

const KEY = 'missa.reading.instrument';

/**
 * O instrumento de quem lê não é segredo; usa o armazenamento seguro porque o app já o inclui,
 * como a aparência e o Lá do afinador. É do aparelho e fica depois de sair da conta (BR68).
 */
export function createSecureReadingInstrumentStore(): ReadingInstrumentStore {
  return {
    async read() {
      const stored = await SecureStore.getItemAsync(KEY);
      return isReadingInstrument(stored) ? stored : null;
    },
    write: (instrument) => SecureStore.setItemAsync(KEY, instrument),
  };
}
