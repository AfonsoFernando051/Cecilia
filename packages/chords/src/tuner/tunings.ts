export type TuningId = 'guitar' | 'bass-4' | 'bass-5' | 'cavaquinho' | 'ukulele' | 'violin';

/** Afinação padrão de um instrumento: as cordas soltas, pelo número MIDI (Dó 4 = 60). */
export interface Tuning {
  readonly id: TuningId;
  /** Na ordem em que o instrumento costuma ser lido, como Mi Lá Ré Sol Si Mi no violão. */
  readonly strings: readonly number[];
}

/** Ordem de exibição: o violão primeiro (ADR-033). */
export const TUNING_IDS: readonly TuningId[] = [
  'guitar',
  'bass-4',
  'bass-5',
  'cavaquinho',
  'ukulele',
  'violin',
];

export const TUNINGS: Readonly<Record<TuningId, Tuning>> = {
  // E2 A2 D3 G3 B3 E4: violão e guitarra.
  guitar: { id: 'guitar', strings: [40, 45, 50, 55, 59, 64] },
  // E1 A1 D2 G2.
  'bass-4': { id: 'bass-4', strings: [28, 33, 38, 43] },
  // B0 E1 A1 D2 G2.
  'bass-5': { id: 'bass-5', strings: [23, 28, 33, 38, 43] },
  // D4 G4 B4 D5.
  cavaquinho: { id: 'cavaquinho', strings: [62, 67, 71, 74] },
  // G4 C4 E4 A4, com o Sol agudo na quarta corda.
  ukulele: { id: 'ukulele', strings: [67, 60, 64, 69] },
  // G3 D4 A4 E5.
  violin: { id: 'violin', strings: [55, 62, 69, 76] },
};
