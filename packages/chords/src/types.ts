/** Classe de altura: 0 = C, 1 = C#/Db, ..., 11 = B. */
export type PitchClass = number;

export type Spelling = 'sharps' | 'flats' | 'neutral';

export type KeyMode = 'major' | 'minor';

export interface MusicalKey {
  readonly tonic: PitchClass;
  readonly mode: KeyMode;
}

/** Acorde reconhecido. O sufixo (qualidade e extensões) é preservado como texto. */
export interface Chord {
  readonly root: PitchClass;
  readonly suffix: string;
  readonly bass: PitchClass | null;
}

export type ChordSymbol =
  | { readonly kind: 'chord'; readonly text: string; readonly chord: Chord }
  | { readonly kind: 'annotation'; readonly text: string };

export interface Segment {
  readonly chord: ChordSymbol | null;
  readonly lyric: string;
}

export type Line =
  | { readonly kind: 'lyrics'; readonly segments: readonly Segment[] }
  | { readonly kind: 'comment'; readonly text: string }
  | { readonly kind: 'empty' };

export type SectionType = 'none' | 'verse' | 'chorus' | 'bridge';

export interface Section {
  readonly type: SectionType;
  readonly label?: string;
  readonly lines: readonly Line[];
}

export interface SongMetadata {
  readonly title?: string;
  readonly subtitle?: string;
  readonly artist?: string;
  readonly key?: string;
}

export type DiagnosticCode =
  | 'unclosed-chord'
  | 'unrecognized-chord'
  | 'ambiguous-major'
  | 'malformed-directive'
  | 'unknown-directive'
  | 'invalid-key'
  | 'unexpected-section-end'
  | 'unclosed-section';

export interface Diagnostic {
  readonly code: DiagnosticCode;
  readonly severity: 'error' | 'warning';
  /** Linha da fonte, começando em 1. */
  readonly line: number;
}

/** AST de uma cifra ChordPro. */
export interface Song {
  readonly metadata: SongMetadata;
  readonly sections: readonly Section[];
  readonly diagnostics: readonly Diagnostic[];
}
