/** Nomes por classe de altura (0 = C). */
const SHARP_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;
const FLAT_NAMES = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"] as const;

/** Grafia usual de cada tom, pela armadura mais simples. */
export const MAJOR_KEYS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"] as const;
export const MINOR_KEYS = ["Cm", "C#m", "Dm", "Ebm", "Em", "Fm", "F#m", "Gm", "G#m", "Am", "Bbm", "Bm"] as const;

/** Tons cuja armadura tem bemóis: os acordes também são escritos com bemóis. */
const FLAT_KEYS: ReadonlySet<string> = new Set(["F", "Bb", "Eb", "Ab", "Db", "Dm", "Gm", "Cm", "Fm", "Bbm", "Ebm"]);

const RARE_ENHARMONICS: Readonly<Record<string, number>> = { Cb: 11, Fb: 4, "E#": 5, "B#": 0 };
const KEY_PATTERN = /^([A-G](?:#|b)?)(m?)$/;

export interface KeyInfo {
  root: string;
  minor: boolean;
  pitchClass: number;
}

export function mod12(value: number): number {
  return ((value % 12) + 12) % 12;
}

/** Deslocamento equivalente mais curto, entre −6 e +5 semitons. */
export function normalizeSemitones(value: number): number {
  return mod12(value + 6) - 6;
}

export function pitchClassOf(note: string): number | null {
  const sharp = (SHARP_NAMES as readonly string[]).indexOf(note);
  if (sharp >= 0) return sharp;
  const flat = (FLAT_NAMES as readonly string[]).indexOf(note);
  if (flat >= 0) return flat;
  return RARE_ENHARMONICS[note] ?? null;
}

export function noteName(pitchClass: number, useFlats: boolean): string {
  return (useFlats ? FLAT_NAMES : SHARP_NAMES)[mod12(pitchClass)] ?? "C";
}

/** Lê um tom como "D", "Em" ou "Bb". Devolve null para valores inválidos. */
export function parseKey(key: string): KeyInfo | null {
  const match = KEY_PATTERN.exec(key.trim());
  if (!match) return null;
  const root = match[1] ?? "";
  const pitchClass = pitchClassOf(root);
  if (pitchClass === null) return null;
  return { root, minor: match[2] === "m", pitchClass };
}

export function isValidKey(key: string): boolean {
  return parseKey(key) !== null;
}

/** Tom após transpor, com a grafia usual: D +2 → E, A +1 → Bb, Em +2 → F#m. */
export function transposeKey(key: string, semitones: number): string {
  const info = parseKey(key);
  if (!info) return key;
  const names = info.minor ? MINOR_KEYS : MAJOR_KEYS;
  return names[mod12(info.pitchClass + semitones)] ?? key;
}

/** Semitons (−6…+5) para ir do tom `from` ao tom `to`. */
export function semitonesBetween(from: string, to: string): number {
  const a = parseKey(from);
  const b = parseKey(to);
  if (!a || !b) return 0;
  return normalizeSemitones(b.pitchClass - a.pitchClass);
}

/** Indica se os acordes de um tom devem ser escritos com bemóis. */
export function prefersFlats(key: string): boolean {
  const info = parseKey(key);
  if (!info) return false;
  const usual = (info.minor ? MINOR_KEYS : MAJOR_KEYS)[info.pitchClass];
  return usual !== undefined && FLAT_KEYS.has(usual);
}

/** Os 12 tons do mesmo modo de `key`, para o seletor de tom. */
export function keysInSameMode(key: string): readonly string[] {
  return parseKey(key)?.minor ? MINOR_KEYS : MAJOR_KEYS;
}
