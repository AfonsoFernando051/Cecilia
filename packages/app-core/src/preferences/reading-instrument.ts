import type { BassInstrument } from '@missa/chords';
import type { ChoiceStore } from './choice-store';

/** Instrumento de quem lê a cifra no modo músico (BR68). */
export type ReadingInstrument = 'guitar' | BassInstrument;

/** Ordem de exibição, com o padrão primeiro. */
export const READING_INSTRUMENTS: readonly ReadingInstrument[] = ['guitar', 'bass-4', 'bass-5'];

/** Onde o aparelho guarda o instrumento: preferência local, não da conta. */
export type ReadingInstrumentStore = ChoiceStore<ReadingInstrument>;

export function isReadingInstrument(value: unknown): value is ReadingInstrument {
  return READING_INSTRUMENTS.some((instrument) => instrument === value);
}

export function isBass(instrument: ReadingInstrument): instrument is BassInstrument {
  return instrument !== 'guitar';
}
