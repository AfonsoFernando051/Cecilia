import { mod12, noteName, pitchClassOf } from "./keys";

export interface ChordParts {
  root: string;
  suffix: string;
  bass: string | null;
}

/**
 * Raiz + sufixo + baixo opcional. O baixo só é reconhecido quando é uma nota,
 * então a notação brasileira "A7/9" mantém "/9" dentro do sufixo.
 */
const CHORD_PATTERN = /^([A-G](?:#|b)?)(.*?)(?:\/([A-G](?:#|b)?))?$/;
const SUFFIX_PATTERN = /^[0-9mMajindugs#b+\-()º°,\/]*$/;
const NO_CHORD: ReadonlySet<string> = new Set(["N.C.", "N.C", "NC"]);

export function splitChord(chord: string): ChordParts | null {
  const match = CHORD_PATTERN.exec(chord.trim());
  if (!match) return null;
  return { root: match[1] ?? "", suffix: match[2] ?? "", bass: match[3] ?? null };
}

export function isValidChord(chord: string): boolean {
  if (NO_CHORD.has(chord)) return true;
  const parts = splitChord(chord);
  return parts !== null && SUFFIX_PATTERN.test(parts.suffix);
}

export function transposeNote(note: string, semitones: number, useFlats: boolean): string {
  const pitchClass = pitchClassOf(note);
  return pitchClass === null ? note : noteName(pitchClass + semitones, useFlats);
}

/**
 * Transpõe raiz e baixo e preserva o sufixo (m7, 7/9, sus4, (11)…).
 * Sem deslocamento efetivo, devolve o acorde exatamente como foi escrito.
 */
export function transposeChord(chord: string, semitones: number, useFlats: boolean): string {
  if (mod12(semitones) === 0) return chord;
  const parts = splitChord(chord);
  if (!parts) return chord;
  const root = transposeNote(parts.root, semitones, useFlats);
  const bass = parts.bass === null ? "" : `/${transposeNote(parts.bass, semitones, useFlats)}`;
  return `${root}${parts.suffix}${bass}`;
}
