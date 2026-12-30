import { isReadingInstrument, type ReadingInstrumentStore } from '@missa/app-core';

const KEY = '@app:reading-instrument:v1';

/**
 * O instrumento de quem lê, neste navegador: não acompanha a conta (BR68). Com o armazenamento
 * bloqueado as duas operações falham, e a escolha vale só nesta visita.
 */
export const browserReadingInstrument: ReadingInstrumentStore = {
  async read() {
    const saved = localStorage.getItem(KEY);
    return isReadingInstrument(saved) ? saved : null;
  },
  async write(instrument) {
    localStorage.setItem(KEY, instrument);
  },
};
