import type { ChoiceStore } from '@missa/app-core';

const KEY = '@app:chord-diagrams:v1';
const SHOWN = 'shown';
const HIDDEN = 'hidden';

/**
 * Se os desenhos dos acordes aparecem no modo músico, neste navegador (BR31). Com o
 * armazenamento bloqueado as duas operações falham, e a escolha vale só nesta visita.
 */
export const browserChordDiagrams: ChoiceStore<boolean> = {
  async read() {
    const saved = localStorage.getItem(KEY);
    return saved === SHOWN ? true : saved === HIDDEN ? false : null;
  },
  async write(shown) {
    localStorage.setItem(KEY, shown ? SHOWN : HIDDEN);
  },
};
