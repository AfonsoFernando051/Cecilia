import { parseChord } from './chord';
import { parseKey } from './key';
import { NO_CHORD_ANNOTATIONS } from './no-chord';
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
 * Linha de acordes escrita sem colchetes, como se copia de uma cifra ("F#m E/G# A"): todas as
 * palavras são acordes. Uma palavra só fica como letra, porque "A" e "E" também são palavras.
 */
function parseBareChordLine(text: string): Line | null {
  if (text.includes('[')) return null;
  const parts = text.split(/(\s+)/).filter((part) => part !== '');
  const words = parts.filter((part) => part.trim() !== '');
  if (words.length < 2 || !words.every((word) => parseChord(word) !== null)) return null;
  const segments: Segment[] = [];
  const leading = parts[0]?.trim() === '' ? (parts.shift() ?? '') : '';
  if (leading) segments.push({ chord: null, lyric: leading });
  for (let index = 0; index < parts.length; index += 2) {
    const word = parts[index] ?? '';
    const chord = parseChord(word);
    if (chord)
      segments.push({ chord: { kind: 'chord', text: word, chord }, lyric: parts[index + 1] ?? '' });
  }
  return { kind: 'lyrics', segments };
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

function parseLine(rawLine: string, lineNumber: number, builder: SongBuilder): void {
  const trimmed = rawLine.trim();

  if (trimmed === '') {
    builder.addLine({ kind: 'empty' }, lineNumber);
  } else if (trimmed.startsWith(SOURCE_COMMENT_PREFIX)) {
    return;
  } else if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    applyDirective(parseDirective(trimmed), lineNumber, builder);
  } else {
    if (trimmed.startsWith('{')) builder.report('malformed-directive', 'error', lineNumber);
    const line = parseBareChordLine(rawLine) ?? parseLyricsLine(rawLine, lineNumber, builder);
    builder.addLine(line, lineNumber);
  }
}

/**
 * Converte texto ChordPro em AST. Nunca lança exceção: problemas viram diagnósticos
 * e o texto original é preservado como letra sempre que possível.
 */
export function parseChordPro(source: string): Song {
  const builder = new SongBuilder();
  if (source === '') return builder.build();
  source.split(/\r?\n/).forEach((line, index) => parseLine(line, index + 1, builder));
  return builder.build();
}
