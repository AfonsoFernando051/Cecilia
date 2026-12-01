export {
  MAJOR_KEYS,
  MINOR_KEYS,
  isValidKey,
  keysInSameMode,
  normalizeSemitones,
  parseKey,
  prefersFlats,
  semitonesBetween,
  transposeKey,
} from "./keys";
export type { KeyInfo } from "./keys";

export { isValidChord, splitChord, transposeChord, transposeNote } from "./transpose";
export type { ChordParts } from "./transpose";

export { parseChordPro } from "./parse";
export type {
  ChordSegment,
  Diagnostic,
  DiagnosticSeverity,
  LyricLine,
  ParsedSong,
  Section,
  SectionKind,
  Word,
} from "./parse";
