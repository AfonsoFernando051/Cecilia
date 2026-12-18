import { normalizePitchClass, parseNote, spellNote } from './note';
import type { KeyMode, MusicalKey, Spelling } from './types';

/** Grafia de cada tonalidade maior, pela armadura. Ambíguas: F# (não Gb), Db (não C#). */
const MAJOR_KEY_SPELLING: readonly Spelling[] = [
  'neutral', // C
  'flats', // Db
  'sharps', // D
  'flats', // Eb
  'sharps', // E
  'flats', // F
  'sharps', // F#
  'sharps', // G
  'flats', // Ab
  'sharps', // A
  'flats', // Bb
  'sharps', // B
];

const RELATIVE_MAJOR_DISTANCE = 3;
const MINOR_SUFFIX = 'm';
const KEY_PATTERN = /^([A-G][#b]?)(m?)$/;

function relativeMajorTonic(key: MusicalKey): number {
  return key.mode === 'major'
    ? key.tonic
    : normalizePitchClass(key.tonic + RELATIVE_MAJOR_DISTANCE);
}

export function parseKey(name: string): MusicalKey | null {
  const match = KEY_PATTERN.exec(name.trim());
  if (!match) return null;
  const tonic = parseNote(match[1] ?? '');
  if (tonic === null) return null;
  return { tonic, mode: match[2] === MINOR_SUFFIX ? 'minor' : 'major' };
}

/** Grafia usada para acordes nesta tonalidade; menores seguem a relativa maior. */
export function spellingForKey(key: MusicalKey): Spelling {
  return MAJOR_KEY_SPELLING[relativeMajorTonic(key)] ?? 'neutral';
}

export function formatKey(key: MusicalKey): string {
  const tonicName = spellNote(key.tonic, spellingForKey(key));
  return key.mode === 'minor' ? `${tonicName}${MINOR_SUFFIX}` : tonicName;
}

export function transposeKey(key: MusicalKey, semitones: number): MusicalKey {
  return { tonic: normalizePitchClass(key.tonic + semitones), mode: key.mode };
}

/** Distância ascendente, de 0 a 11 semitons, entre as tônicas. */
export function semitonesBetween(from: MusicalKey, to: MusicalKey): number {
  return normalizePitchClass(to.tonic - from.tonic);
}

export function listKeys(mode: KeyMode): MusicalKey[] {
  return Array.from({ length: 12 }, (_, tonic) => ({ tonic, mode }));
}

/** Posições do instrumento para manter o tom que soa com capotraste. */
export function shapeKey(soundKey: string, capo: number): string {
  const key = parseKey(soundKey);
  return key && capo % 12 !== 0 ? formatKey(transposeKey(key, -capo)) : soundKey;
}
