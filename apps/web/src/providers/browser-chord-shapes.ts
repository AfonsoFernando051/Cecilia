import { parseChosenShapes, type ChoiceStore } from '@missa/app-core';
import type { ChosenShapes } from '@missa/chords';

const KEY = '@app:chord-shapes:v1';

/**
 * A forma escolhida para cada acorde, neste navegador (BR86). Com o armazenamento bloqueado as
 * duas operações falham, e a escolha vale só nesta visita.
 */
export const browserChordShapes: ChoiceStore<ChosenShapes> = {
  async read() {
    return parseChosenShapes(localStorage.getItem(KEY));
  },
  async write(shapes) {
    localStorage.setItem(KEY, JSON.stringify(shapes));
  },
};
