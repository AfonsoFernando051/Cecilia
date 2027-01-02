import { NOTE_PATTERN, normalizePitchClass, parseNote, spellNote } from './note';
import type { Chord, Spelling } from './types';

/**
 * Sufixo aceito: qualidade e extensões em notação internacional ou brasileira
 * (m, 7M, maj7, °, ø, sus4, add9, 4(9), m7(b5), 6/9, 7(9/#11), 9/sus4...). É preservado
 * como texto. A barra só fica no sufixo antes de outra extensão; antes de uma nota, abre o baixo.
 */
const SUFFIX_PATTERN =
  /^(?:maj|min|dim|aug|sus|add|alt|m|M|°|º|ø|\+|-|#|b|\d|\(|\)|\/(?=[#b+-]?\d|add|sus)|,|\.)*$/;
const CHORD_PATTERN = new RegExp(`^(${NOTE_PATTERN})(.*?)(?:/(${NOTE_PATTERN}))?$`);

export function parseChord(symbol: string): Chord | null {
  const match = CHORD_PATTERN.exec(symbol);
  if (!match) return null;
  const [, rootText = '', suffix = '', bassText] = match;
  if (!SUFFIX_PATTERN.test(suffix)) return null;
  const root = parseNote(rootText);
  if (root === null) return null;
  const bass = bassText === undefined ? null : parseNote(bassText);
  return { root, suffix, bass };
}

export function formatChord(chord: Chord, spelling: Spelling): string {
  const root = spellNote(chord.root, spelling);
  const bass = chord.bass === null ? '' : `/${spellNote(chord.bass, spelling)}`;
  return `${root}${chord.suffix}${bass}`;
}

/** Transpõe raiz e baixo; o sufixo não muda. */
export function transposeChord(chord: Chord, semitones: number): Chord {
  return {
    root: normalizePitchClass(chord.root + semitones),
    suffix: chord.suffix,
    bass: chord.bass === null ? null : normalizePitchClass(chord.bass + semitones),
  };
}
