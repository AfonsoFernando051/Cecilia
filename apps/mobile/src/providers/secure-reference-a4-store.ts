import * as SecureStore from 'expo-secure-store';
import type { ReferenceA4Store } from '../features/tuner/reference-a4';

const KEY = 'missa.tuner.referenceA4';

/** Só dígitos: o afinador oferece hertz inteiros; quem decide a faixa é a tela. */
const HERTZ = /^\d+$/;

/**
 * O Lá de referência não é segredo; usa o armazenamento seguro porque o app já o inclui, como a
 * aparência. É do aparelho e fica depois de sair da conta (ADR-033, decisão 3).
 */
export function createSecureReferenceA4Store(): ReferenceA4Store {
  return {
    async read() {
      const stored = await SecureStore.getItemAsync(KEY);
      return stored !== null && HERTZ.test(stored) ? Number(stored) : null;
    },
    write: (hertz) => SecureStore.setItemAsync(KEY, String(hertz)),
  };
}
