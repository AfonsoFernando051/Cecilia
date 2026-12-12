import { normalizePitchClass, spellNote } from '../note';
import type { PitchClass } from '../types';

/** Número MIDI do Lá 4, a nota de referência. */
const A4_MIDI = 69;
const SEMITONES_PER_OCTAVE = 12;
const CENTS_PER_OCTAVE = 1200;
const CENTS_PER_SEMITONE = 100;
/** O MIDI começa no Dó −1: o Dó 4 é 60. */
const MIDI_OCTAVE_OFFSET = 1;

/** Lá de referência ajustável pela pessoa (ADR-033, decisão 3). */
export const DEFAULT_REFERENCE_A4 = 440;
export const MIN_REFERENCE_A4 = 430;
export const MAX_REFERENCE_A4 = 450;

/** Nota identificada pelo número MIDI (Dó 4 = 60, Lá 4 = 69). */
export interface TunerNote {
  readonly midi: number;
  readonly pitchClass: PitchClass;
  readonly octave: number;
}

export function isReferenceA4(hertz: number): boolean {
  return hertz >= MIN_REFERENCE_A4 && hertz <= MAX_REFERENCE_A4;
}

export function frequencyOfNote(midi: number, referenceA4: number): number {
  return referenceA4 * 2 ** ((midi - A4_MIDI) / SEMITONES_PER_OCTAVE);
}

/** Distância em cents de `frequency` até `target`; negativa quando está abaixo. */
export function centsBetween(frequency: number, target: number): number {
  return CENTS_PER_OCTAVE * Math.log2(frequency / target);
}

/** A nota mais próxima de uma frequência e o desvio até ela, em cents. */
export function describePitch(
  frequency: number,
  referenceA4: number,
): { readonly midi: number; readonly cents: number } {
  const semitonesFromA4 = centsBetween(frequency, referenceA4) / CENTS_PER_SEMITONE;
  const midi = A4_MIDI + Math.round(semitonesFromA4);
  return { midi, cents: centsBetween(frequency, frequencyOfNote(midi, referenceA4)) };
}

export function noteOfMidi(midi: number): TunerNote {
  return {
    midi,
    pitchClass: normalizePitchClass(midi),
    octave: Math.floor(midi / SEMITONES_PER_OCTAVE) - MIDI_OCTAVE_OFFSET,
  };
}

/** Nome em letras, com sustenidos e a oitava, como o afinador mostra: E2, C#4. */
export function noteName(midi: number): string {
  const { pitchClass, octave } = noteOfMidi(midi);
  return `${spellNote(pitchClass, 'sharps')}${octave}`;
}
