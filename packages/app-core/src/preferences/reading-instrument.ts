import type { BassInstrument } from '@missa/chords';

/** Instrumento de quem lê a cifra no modo músico (BR68). */
export type ReadingInstrument = 'guitar' | BassInstrument;

/** Ordem de exibição, com o padrão primeiro. */
export const READING_INSTRUMENTS: readonly ReadingInstrument[] = ['guitar', 'bass-4', 'bass-5'];

/** Onde o aparelho guarda o instrumento: preferência local, não da conta. */
export interface ReadingInstrumentStore {
  read(): Promise<ReadingInstrument | null>;
  write(instrument: ReadingInstrument): Promise<void>;
}

export function isReadingInstrument(value: unknown): value is ReadingInstrument {
  return READING_INSTRUMENTS.some((instrument) => instrument === value);
}

export function isBass(instrument: ReadingInstrument): instrument is BassInstrument {
  return instrument !== 'guitar';
}
