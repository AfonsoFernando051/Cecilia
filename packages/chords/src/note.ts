import type { PitchClass, Spelling } from './types';

export type { PitchClass, Spelling } from './types';

const NATURAL_PITCH_CLASSES: Readonly<Record<string, PitchClass>> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

const NOTE_NAMES: Readonly<Record<Spelling, readonly string[]>> = {
  sharps: ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'],
  flats: ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'],
  // Tonalidades sem acidentes (C, Am): grafia mais usual de cada nota cromática.
  neutral: ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'],
};

const OCTAVE = 12;

/** Reconhece uma nota no início do texto: letra A–G seguida de # ou b opcional. */
export const NOTE_PATTERN = '[A-G][#b]?';

export function normalizePitchClass(value: number): PitchClass {
  return ((value % OCTAVE) + OCTAVE) % OCTAVE;
}

export function parseNote(text: string): PitchClass | null {
  const match = new RegExp(`^${NOTE_PATTERN}$`).exec(text);
  if (!match) return null;
  const natural = NATURAL_PITCH_CLASSES[text.charAt(0)];
  if (natural === undefined) return null;
  const accidental = text.charAt(1);
  const offset = accidental === '#' ? 1 : accidental === 'b' ? -1 : 0;
  return normalizePitchClass(natural + offset);
}

export function spellNote(pitchClass: PitchClass, spelling: Spelling): string {
  const name = NOTE_NAMES[spelling][normalizePitchClass(pitchClass)];
  if (name === undefined) throw new RangeError(`invalid pitch class: ${pitchClass}`);
  return name;
}
