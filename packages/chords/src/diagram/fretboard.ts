import { normalizePitchClass } from '../note';
import type { PitchClass } from '../types';

/** Casa de cada corda, da mais grave à mais aguda: -1 abafada, 0 solta. */
export type Frets = readonly number[];

export const MUTED = -1;
export const OPEN = 0;

/** Mi Lá Ré Sol Si Mi, em semitons (MIDI), da corda mais grave à mais aguda. */
const STANDARD_TUNING = [40, 45, 50, 55, 59, 64] as const;
export const STRING_COUNT = STANDARD_TUNING.length;

export function pitchClassAt(stringIndex: number, fret: number): PitchClass {
  return normalizePitchClass((STANDARD_TUNING[stringIndex] ?? 0) + fret);
}

/** Casa em que a corda toca a nota, de 0 a 11. */
export function fretOf(stringIndex: number, pitch: PitchClass): number {
  return normalizePitchClass(pitch - pitchClassAt(stringIndex, OPEN));
}

export function frettedFrets(frets: Frets): number[] {
  return frets.filter((fret) => fret > OPEN);
}

/** Notas que soam, como classes de altura. */
export function soundingPitches(frets: Frets): Set<PitchClass> {
  return new Set(
    frets.flatMap((fret, index) => (fret === MUTED ? [] : [pitchClassAt(index, fret)])),
  );
}

/** Lê uma forma escrita como "x32010". */
export function readFrets(text: string): Frets {
  return [...text].map((symbol) => (symbol === 'x' ? MUTED : Number(symbol)));
}

/** Se a segunda forma é a primeira com as mesmas cordas ou com menos cordas soando. */
export function coversFrets(frets: Frets, other: Frets): boolean {
  return other.every((fret, index) => fret === MUTED || fret === frets[index]);
}
