import { parseChord } from '../chord';
import { parseKey } from '../key';
import { NO_CHORD_ANNOTATIONS } from '../no-chord';
import type { MusicalKey } from '../types';
import { parseSectionLabel, type SectionLabel } from './section-label';

export interface ChordSheetConversion {
  readonly chordPro: string;
  /** Tom indicado numa linha "Tom: G" da cifra, se reconhecido. */
  readonly key: MusicalKey | null;
  /** Acordes colocados no ChordPro; zero indica um texto sem cifra reconhecível. */
  readonly chordCount: number;
}

/** Palavra de uma linha com a coluna em que começa. */
interface Token {
  readonly text: string;
  readonly column: number;
}

/** Marca de uma linha de acordes: o acorde, a repetição `(2x)` ou a barra `|`. */
interface Mark extends Token {
  readonly kind: 'chord' | 'repeat' | 'bar';
}

const TOKEN_PATTERN = /\S+/g;
const REPEAT_MARK = /^\(?(?:\d+x|x\d+)\)?$/i;
const BAR_MARK = /^\|+$/;
const KEY_LINE = /^\s*tom\s*:\s*(\S+)/i;

function tokenize(line: string): Token[] {
  return [...line.matchAll(TOKEN_PATTERN)].map((match) => ({
    text: match[0],
    column: match.index,
  }));
}

function markKind(text: string): Mark['kind'] | null {
  if (parseChord(text) !== null || NO_CHORD_ANNOTATIONS.has(text)) return 'chord';
  if (REPEAT_MARK.test(text)) return 'repeat';
  if (BAR_MARK.test(text)) return 'bar';
  return null;
}

/** Linha só de marcas, com ao menos um acorde; qualquer outra palavra a torna letra. */
function parseChordLine(line: string): readonly Mark[] | null {
  const marks: Mark[] = [];
  for (const token of tokenize(line)) {
    const kind = markKind(token.text);
    if (kind === null) return null;
    marks.push({ ...token, kind });
  }
  return marks.some((mark) => mark.kind === 'chord') ? marks : null;
}

const isChordText = (text: string) => parseChordLine(text) !== null;
const chordsOf = (marks: readonly Mark[]) => marks.filter((mark) => mark.kind === 'chord');

/**
 * Sem recuo e sem espaços repetidos: no ChordPro eles não posicionam acordes, e o texto
 * extraído de PDF os produz ao reconstruir as colunas.
 */
function tidyLyric(lyric: string): string {
  return lyric.trim().replace(/ {2,}/g, ' ');
}

/**
 * Posição da letra que recebe o acorde: o caractere sob ele ou, se ali houver espaço, o
 * início da palavra seguinte. Sem palavra seguinte, o fim da letra.
 */
function anchorOf(column: number, lyric: string): number {
  const offset = lyric.slice(column).search(/\S/);
  return offset === -1 ? lyric.length : column + offset;
}

/** Acordes entram na letra; a repetição vai para o fim da linha e as barras saem. */
function mergeChords(marks: readonly Mark[], lyricLine: string): string {
  const lyric = lyricLine.trimEnd();
  let merged = '';
  let cursor = 0;
  for (const chord of chordsOf(marks)) {
    const anchor = anchorOf(chord.column, lyric);
    // Acordes depois do fim da letra ficam separados por espaço, um após o outro.
    const separator = anchor === lyric.length ? ' ' : '';
    merged += `${lyric.slice(cursor, anchor)}${separator}[${chord.text}]`;
    cursor = anchor;
  }
  const repeats = marks.filter((mark) => mark.kind === 'repeat').map((mark) => ` ${mark.text}`);
  return tidyLyric(merged + lyric.slice(cursor) + repeats.join(''));
}

function marksOnly(marks: readonly Mark[]): string {
  return marks.map((mark) => (mark.kind === 'chord' ? `[${mark.text}]` : mark.text)).join(' ');
}

/** Colchetes e chaves na letra virariam acorde ou diretiva no ChordPro. */
const MARKUP_REPLACEMENTS: Readonly<Record<string, string>> = {
  '[': '(',
  ']': ')',
  '{': '(',
  '}': ')',
};

/** Acorde já escrito entre colchetes na letra, como em `[G]Luz`. */
const INLINE_CHORD = /\[([^[\]]*)\]/g;

function inlineChords(lyric: string): RegExpExecArray[] {
  return [...lyric.matchAll(INLINE_CHORD)].filter((match) => markKind(match[1] ?? '') === 'chord');
}

/**
 * Troca caractere por caractere, para a coluna dos acordes continuar valendo. Os
 * colchetes de um acorde já escrito na letra ficam.
 */
function escapeMarkup(lyric: string): string {
  const kept = new Set(
    inlineChords(lyric).flatMap(({ index, 0: whole }) => [index, index + whole.length - 1]),
  );
  return lyric.replace(/[[\]{}]/g, (character, offset: number) =>
    kept.has(offset) ? character : (MARKUP_REPLACEMENTS[character] ?? character),
  );
}

type SheetLine =
  | { readonly kind: 'chords'; readonly marks: readonly Mark[] }
  | { readonly kind: 'key'; readonly key: MusicalKey }
  | { readonly kind: 'label'; readonly label: SectionLabel; readonly marks: readonly Mark[] }
  | { readonly kind: 'lyrics'; readonly text: string; readonly chordCount: number }
  | { readonly kind: 'empty' };

function parseKeyLine(line: string): MusicalKey | null {
  const match = KEY_LINE.exec(line);
  return match ? parseKey(match[1] ?? '') : null;
}

function classify(line: string): SheetLine {
  if (line.trim() === '') return { kind: 'empty' };
  const marks = parseChordLine(line);
  if (marks) return { kind: 'chords', marks };
  const key = parseKeyLine(line);
  if (key) return { kind: 'key', key };
  const label = parseSectionLabel(line, isChordText);
  if (label) return { kind: 'label', label, marks: parseChordLine(label.rest) ?? [] };
  const text = escapeMarkup(line.trimEnd());
  return { kind: 'lyrics', text, chordCount: inlineChords(text).length };
}

function chordsIn(line: SheetLine): number {
  if (line.kind === 'chords' || line.kind === 'label') return chordsOf(line.marks).length;
  return line.kind === 'lyrics' ? line.chordCount : 0;
}

/** Acumula as linhas ChordPro e fecha o refrão aberto quando a seção termina. */
class ChordProWriter {
  private readonly lines: string[] = [];
  private chorusOpen = false;
  private afterLabel = false;

  label({ text, chorus }: SectionLabel): void {
    this.closeChorus();
    this.push(chorus ? `{start_of_chorus: ${text}}` : `{comment: ${text}}`);
    this.chorusOpen = chorus;
    this.afterLabel = true;
  }

  line(text: string): void {
    this.push(text);
  }

  /** Linha em branco logo depois do rótulo não encerra a seção que ele abre. */
  blank(): void {
    if (this.afterLabel) return;
    this.closeChorus();
    this.push('');
  }

  build(): string {
    this.closeChorus();
    // Sem linhas em branco no início e no fim, e no máximo uma entre estrofes.
    const kept = this.lines.filter(
      (line, index) => line !== '' || (index > 0 && this.lines[index - 1] !== ''),
    );
    if (kept.at(-1) === '') kept.pop();
    return kept.join('\n');
  }

  private push(line: string): void {
    this.lines.push(line);
    this.afterLabel = false;
  }

  private closeChorus(): void {
    if (!this.chorusOpen) return;
    this.chorusOpen = false;
    this.push('{end_of_chorus}');
  }
}

/**
 * Converte uma cifra em texto, com acordes na linha de cima e letra na de baixo, em
 * ChordPro. As colunas do texto definem sobre qual caractere da letra cada acorde fica.
 * Nunca lança exceção: o que não é acorde, rótulo nem tom é mantido como letra.
 */
export function convertChordSheet(text: string): ChordSheetConversion {
  const lines = text.split(/\r?\n/).map(classify);
  const writer = new ChordProWriter();
  let key: MusicalKey | null = null;

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    const next = lines[index + 1];
    if (line?.kind === 'chords' && next?.kind === 'lyrics') {
      writer.line(mergeChords(line.marks, next.text));
      index++;
    } else if (line?.kind === 'chords') {
      writer.line(marksOnly(line.marks));
    } else if (line?.kind === 'key') {
      key ??= line.key;
    } else if (line?.kind === 'label') {
      writer.label(line.label);
      if (line.marks.length > 0) writer.line(marksOnly(line.marks));
    } else if (line?.kind === 'lyrics') {
      writer.line(tidyLyric(line.text));
    } else {
      writer.blank();
    }
  }

  const chordCount = lines.reduce((sum, line) => sum + chordsIn(line), 0);
  return { chordPro: writer.build(), key, chordCount };
}
