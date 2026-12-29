import { shapeKey } from '@missa/chords';
import { isBass, type ReadingInstrument } from '../preferences/reading-instrument';

/**
 * Tom em que a cifra é escrita na tela. O capotraste troca as formas do violão, não o som: o
 * baixo, que não o usa, lê sempre o tom que soa (BR68).
 */
export function sheetKey(reading: {
  readonly soundKey: string;
  readonly capo: number;
  readonly instrument: ReadingInstrument;
}): string {
  return isBass(reading.instrument) ? reading.soundKey : shapeKey(reading.soundKey, reading.capo);
}
