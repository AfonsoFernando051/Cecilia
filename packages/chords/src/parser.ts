import { parseChord } from './chord';
import { withoutInvisible } from './invisible-characters';
import { parseKey } from './key';
import { NO_CHORD_ANNOTATIONS } from './no-chord';
import { isBareTabStaff, isNamedTabStaff } from './riffs/tab-staff';
import { isSheetInfo, parseSectionLabel } from './sheet-import/section-label';
import { parseSeparatedChordLine } from './sheet-import/separated-chord-line';
import type {
  ChordSymbol,
  Diagnostic,
  DiagnosticCode,
  Line,
  Section,
  SectionType,
  Segment,
  Song,
  SongMetadata,
} from './types';

type MetadataField = keyof SongMetadata;

const METADATA_DIRECTIVES: Readonly<Record<string, MetadataField>> = {
  title: 'title',
  t: 'title',
  subtitle: 'subtitle',
  st: 'subtitle',
  artist: 'artist',
  key: 'key',
};

const COMMENT_DIRECTIVES = new Set(['comment', 'c']);

const SECTION_START_DIRECTIVES: Readonly<Record<string, Exclude<SectionType, 'none'>>> = {
  start_of_chorus: 'chorus',
  soc: 'chorus',
  start_of_verse: 'verse',
  sov: 'verse',
  start_of_bridge: 'bridge',
  sob: 'bridge',
};

const SECTION_END_DIRECTIVES = new Set([
  'end_of_chorus',
  'eoc',
  'end_of_verse',
  'eov',
  'end_of_bridge',
  'eob',
]);

const SOURCE_COMMENT_PREFIX = '#';

interface OpenSection {
  type: SectionType;
  label?: string;
  lines: Line[];
  startLine: number;
}

interface Directive {
  readonly name: string;
  readonly value: string;
}

/** Estado mutável e local de uma única chamada a `parseChordPro`. */
class SongBuilder {
  private readonly metadata: { -readonly [K in MetadataField]?: string } = {};
  private readonly sections: Section[] = [];
  private readonly diagnostics: Diagnostic[] = [];
  private current: OpenSection | null = null;

  report(code: DiagnosticCode, severity: Diagnostic['severity'], line: number): void {
    this.diagnostics.push({ code, severity, line });
  }

  setMetadata(field: MetadataField, value: string, lineNumber: number): void {
    if (field === 'key' && parseKey(value) === null) {
      this.report('invalid-key', 'warning', lineNumber);
      return;
    }
    this.metadata[field] = value;
  }

  addLine(line: Line, lineNumber: number): void {
    this.current ??= { type: 'none', lines: [], startLine: lineNumber };
    this.current.lines.push(line);
  }

  startSection(type: SectionType, label: string, lineNumber: number): void {
    if (this.current && this.current.type !== 'none') {
      this.report('unclosed-section', 'warning', this.current.startLine);
    }
    this.flush();
    this.current = { type, lines: [], startLine: lineNumber, ...(label ? { label } : {}) };
  }

  endSection(lineNumber: number): void {
    if (!this.current || this.current.type === 'none') {
      this.report('unexpected-section-end', 'warning', lineNumber);
      return;
    }
    this.flush();
  }

  build(): Song {
    if (this.current && this.current.type !== 'none') {
      this.report('unclosed-section', 'warning', this.current.startLine);
    }
    this.flush();
    return { metadata: this.metadata, sections: this.sections, diagnostics: this.diagnostics };
  }

  private flush(): void {
    if (!this.current) return;
    const { type, label, lines } = this.current;
    this.sections.push({ type, lines, ...(label === undefined ? {} : { label }) });
    this.current = null;
  }
}

function parseDirective(text: string): Directive {
  const body = text.slice(1, -1);
  const separator = body.indexOf(':');
  if (separator === -1) return { name: body.trim().toLowerCase(), value: '' };
  return {
    name: body.slice(0, separator).trim().toLowerCase(),
    value: body.slice(separator + 1).trim(),
  };
}

function toChordSymbol(text: string): { symbol: ChordSymbol; recognized: boolean } {
  const chord = parseChord(text);
  if (chord) return { symbol: { kind: 'chord', text, chord }, recognized: true };
  return { symbol: { kind: 'annotation', text }, recognized: NO_CHORD_ANNOTATIONS.has(text) };
}

function parseLyricsLine(text: string, lineNumber: number, builder: SongBuilder): Line {
  const segments: Segment[] = [];
  let pendingChord: ChordSymbol | null = null;
  let cursor = 0;

  while (cursor < text.length) {
    const open = text.indexOf('[', cursor);
    const close = open === -1 ? -1 : text.indexOf(']', open);
    if (open === -1 || close === -1) {
      if (open !== -1) builder.report('unclosed-chord', 'error', lineNumber);
      segments.push({ chord: pendingChord, lyric: text.slice(cursor) });
      return { kind: 'lyrics', segments };
    }
    const lyric = text.slice(cursor, open);
    if (pendingChord || lyric) segments.push({ chord: pendingChord, lyric });
    const { symbol, recognized } = toChordSymbol(text.slice(open + 1, close));
    if (!recognized) builder.report('unrecognized-chord', 'warning', lineNumber);
    pendingChord = symbol;
    cursor = close + 1;
  }

  if (pendingChord) segments.push({ chord: pendingChord, lyric: '' });
  return { kind: 'lyrics', segments };
}

/**
 * Marca de uma linha escrita sem colchetes, com a coluna em que começa: o acorde ou, como
 * anotação, o que vem entre os acordes, como `(`, `-` e `2x`.
 */
interface BareMark {
  readonly symbol: ChordSymbol;
  readonly column: number;
}

/** Sozinhas, são também palavras da letra; reticências não mudam isso. */
const WORD_LIKE_CHORD = /^[AE]\.*$/;
/** O que só se escreve junto de acordes: "E (2x)" e "| A |" não são letra. */
const CHORD_COMPANION = /^(?:[(|]+|\(?(?:\d+x|x\d+)\)?)$/i;

/** As marcas de uma linha só de acordes ("F#m E/G# A", "(G D) 2x"); `null` quando há letra. */
function parseBareMarks(text: string): readonly BareMark[] | null {
  const marks = parseSeparatedChordLine(text)?.map(({ text: written, column }) => ({
    symbol: toChordSymbol(written).symbol,
    column,
  }));
  return marks?.some(({ symbol }) => symbol.kind === 'chord') ? marks : null;
}

/** Um "A" ou "E" sem outro acorde nem repetição, barra ou parêntese na linha. */
function isWordLike(marks: readonly BareMark[]): boolean {
  const texts = marks.map(({ symbol }) => symbol.text);
  const chords = marks.filter(({ symbol }) => symbol.kind === 'chord');
  return (
    chords.length === 1 &&
    texts.some((text) => WORD_LIKE_CHORD.test(text)) &&
    !texts.some((text) => CHORD_COMPANION.test(text))
  );
}

/** Linha de acordes sem rótulo; um "A" ou "E" sozinho fica como letra, porque também é palavra. */
function parseBareChords(text: string): readonly BareMark[] | null {
  const marks = parseBareMarks(text);
  return marks && !isWordLike(marks) ? marks : null;
}

const readLabel = (text: string) =>
  parseSectionLabel(text, (rest) => parseBareMarks(rest) !== null);

interface LabelledChords {
  readonly label: string;
  readonly chords: Line;
}

/** O rótulo com os acordes na mesma linha, como "Intro: G D"; "Tom: G" não é um trecho. */
function parseLabelledChords(text: string): LabelledChords | null {
  const label = isSheetInfo(text) ? null : readLabel(text);
  const marks = label && parseBareMarks(label.rest);
  return marks && { label: label.text, chords: chordsAlone(marks, label.rest) };
}

/** A letra que pode receber os acordes da linha de cima; rótulo, pauta e diretiva não são letra. */
function isPlainLyric(text: string): boolean {
  const trimmed = text.trim();
  return (
    trimmed !== '' &&
    !trimmed.startsWith(SOURCE_COMMENT_PREFIX) &&
    !trimmed.startsWith('{') &&
    !trimmed.includes('[') &&
    !isNamedTabStaff(text) &&
    !isBareTabStaff(text) &&
    readLabel(text) === null &&
    parseBareChords(text) === null
  );
}

/** Cada acorde sobre a coluna dele; os que passam do fim da letra seguem um após o outro. */
function chordsOverLyric(chords: readonly BareMark[], lyric: string): Line {
  const segments: Segment[] = [];
  let chord: ChordSymbol | null = null;
  let cursor = 0;
  for (const { symbol, column } of chords) {
    const anchor = Math.min(column, lyric.length);
    const text = lyric.slice(cursor, anchor) + (column >= lyric.length ? ' ' : '');
    if (chord || text) segments.push({ chord, lyric: text });
    chord = symbol;
    cursor = anchor;
  }
  segments.push({ chord, lyric: lyric.slice(cursor) });
  return { kind: 'lyrics', segments };
}

/** Os acordes sozinhos na linha, com os espaços entre eles. */
function chordsAlone(chords: readonly BareMark[], text: string): Line {
  const leading = text.slice(0, chords[0]?.column ?? 0);
  const segments = chords.map(({ symbol, column }, index) => ({
    chord: symbol,
    lyric: text.slice(column + symbol.text.length, chords[index + 1]?.column ?? text.length),
  }));
  return {
    kind: 'lyrics',
    segments: leading ? [{ chord: null, lyric: leading }, ...segments] : segments,
  };
}

/** "BM" é si maior, mas quem copia de um texto em maiúsculas costuma querer "Bm". */
function reportAmbiguousMajor(line: Line, lineNumber: number, builder: SongBuilder): void {
  if (line.kind !== 'lyrics') return;
  const ambiguous = line.segments.some(
    ({ chord }) => chord?.kind === 'chord' && chord.chord.suffix === 'M',
  );
  if (ambiguous) builder.report('ambiguous-major', 'warning', lineNumber);
}

function applyDirective(directive: Directive, lineNumber: number, builder: SongBuilder): void {
  const { name, value } = directive;
  const metadataField = METADATA_DIRECTIVES[name];
  const sectionType = SECTION_START_DIRECTIVES[name];

  if (metadataField) builder.setMetadata(metadataField, value, lineNumber);
  else if (COMMENT_DIRECTIVES.has(name))
    builder.addLine({ kind: 'comment', text: value }, lineNumber);
  else if (sectionType) builder.startSection(sectionType, value, lineNumber);
  else if (SECTION_END_DIRECTIVES.has(name)) builder.endSection(lineNumber);
  else builder.report('unknown-directive', 'warning', lineNumber);
}

/** Lê a linha e devolve quantas linhas da fonte ela usou: os acordes levam junto a letra de baixo. */
function parseLine(
  rawLine: string,
  nextLine: string | undefined,
  lineNumber: number,
  builder: SongBuilder,
): number {
  const trimmed = rawLine.trim();

  if (trimmed === '') {
    builder.addLine({ kind: 'empty' }, lineNumber);
    return 1;
  }
  if (trimmed.startsWith(SOURCE_COMMENT_PREFIX)) return 1;
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    applyDirective(parseDirective(trimmed), lineNumber, builder);
    return 1;
  }
  if (trimmed.startsWith('{')) builder.report('malformed-directive', 'error', lineNumber);

  const labelled = parseLabelledChords(rawLine);
  if (labelled) {
    builder.addLine({ kind: 'comment', text: labelled.label }, lineNumber);
    reportAmbiguousMajor(labelled.chords, lineNumber, builder);
    builder.addLine(labelled.chords, lineNumber);
    return 1;
  }

  const chords = parseBareChords(rawLine);
  const lyric = chords && nextLine !== undefined && isPlainLyric(nextLine) ? nextLine : null;
  const line = !chords
    ? parseLyricsLine(rawLine, lineNumber, builder)
    : lyric === null
      ? chordsAlone(chords, rawLine)
      : chordsOverLyric(chords, lyric);
  reportAmbiguousMajor(line, lineNumber, builder);
  builder.addLine(line, lineNumber);
  return lyric === null ? 1 : 2;
}

/**
 * Converte texto ChordPro em AST. Nunca lança exceção: problemas viram diagnósticos
 * e o texto original é preservado como letra sempre que possível.
 */
export function parseChordPro(source: string): Song {
  const builder = new SongBuilder();
  if (source === '') return builder.build();
  const lines = withoutInvisible(source).split(/\r?\n/);
  let index = 0;
  while (index < lines.length) {
    index += parseLine(lines[index] ?? '', lines[index + 1], index + 1, builder);
  }
  return builder.build();
}
