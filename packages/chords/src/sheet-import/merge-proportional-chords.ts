import type { Mark } from './chord-line';
import { isNamedTabStaff } from '../riffs/tab-staff';
import { proportionalWidth } from './proportional-width';
import { parseSectionLabel } from './section-label';
import { parseSeparatedChordLine } from './separated-chord-line';

/** Trecho da letra, do primeiro caractere ao seguinte ao último. */
interface Syllable {
  readonly start: number;
  readonly end: number;
}

const WORD = /\p{L}+/gu;
const VOWEL = /[aeiouyáéíóúâêôãõàü]/i;
/** Encontros que começam a sílaba juntos: `br`, `cl`, `nh`. */
const JOINED_ONSET = /(?:[pbtdcgfv][lr]|[cln]h)$/i;

/** Onde cada sílaba começa: a última consoante entre duas vogais, ou o encontro inteiro. */
function syllableStarts(word: string): number[] {
  const starts = [0];
  let index = 0;
  const skip = (vowel: boolean) => {
    while (index < word.length && VOWEL.test(word.charAt(index)) === vowel) index++;
  };
  skip(false);
  while (index < word.length) {
    skip(true);
    const consonants = index;
    skip(false);
    if (index < word.length) {
      starts.push(index - (JOINED_ONSET.test(word.slice(consonants, index)) ? 2 : 1));
    }
  }
  return starts;
}

function syllablesOf(lyric: string): Syllable[] {
  return [...lyric.matchAll(WORD)].flatMap(({ 0: word, index }) => {
    const starts = syllableStarts(word);
    return starts.map((start, position) => ({
      start: index + start,
      end: index + (starts[position + 1] ?? word.length),
    }));
  });
}

/** O `)` que fecha um grupo, como em `(G D)`, vem colado ao último acorde. */
const withoutGroupEnd = (mark: Mark): Mark => ({
  ...mark,
  text: mark.text.replace(/^([^(]+)\)$/, '$1'),
});

/** Meio do acorde desenhado: é sobre ele que fica a sílaba cantada. */
const centerOf = ({ text, column }: Mark, line: string) =>
  proportionalWidth(line.slice(0, column)) + proportionalWidth(text) / 2;

function mergeLine(line: string, marks: readonly Mark[], lyricLine: string): string {
  const lyric = lyricLine.trimEnd();
  const syllables = syllablesOf(lyric).map(({ start, end }) => ({
    start,
    right: proportionalWidth(lyric.slice(0, end)),
  }));
  let merged = '';
  let cursor = 0;
  for (const mark of marks.filter(({ kind }) => kind === 'chord')) {
    const center = centerOf(mark, line);
    const below = syllables.find(({ right }) => center < right)?.start ?? lyric.length;
    const anchor = Math.max(below, cursor);
    const separator = anchor === lyric.length ? ' ' : '';
    merged += `${lyric.slice(cursor, anchor)}${separator}[${mark.text}]`;
    cursor = anchor;
  }
  const repeats = marks.filter(({ kind }) => kind === 'repeat').map(({ text }) => ` ${text}`);
  return merged + lyric.slice(cursor) + repeats.join('');
}

const isChordText = (text: string) => parseSeparatedChordLine(text) !== null;

const isLyric = (line: string | undefined): line is string =>
  line !== undefined &&
  line.trim() !== '' &&
  !isChordText(line) &&
  !isNamedTabStaff(line) &&
  parseSectionLabel(line, isChordText) === null;

/**
 * Junta à letra os acordes da linha de cima num texto alinhado a olho em fonte proporcional,
 * como a descrição de um vídeo. Nela a coluna do caractere não diz nada: o acorde vai para o
 * início da sílaba desenhada embaixo dele. As demais linhas ficam para `convertChordSheet`.
 */
export function mergeProportionalChords(text: string): string {
  const lines = text.split('\n');
  const merged: string[] = [];
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? '';
    const marks = parseSeparatedChordLine(line)?.map(withoutGroupEnd);
    const next = lines[index + 1];
    if (marks && isLyric(next)) {
      merged.push(mergeLine(line, marks, next));
      index++;
    } else if (marks) {
      merged.push(marks.flatMap(({ text }) => (/^[()]$/.test(text) ? [] : [text])).join(' '));
    } else {
      merged.push(line);
    }
  }
  return merged.join('\n');
}
