import { isNamedTabStaff } from '../riffs/tab-staff';
import { markKind, parseChordLine, type Mark } from './chord-line';

/** Barra, parêntese que abre um grupo ou traço único entre acordes; vários traços são de pauta. */
const SEPARATOR = /\|+|\(|(?<![-–—])[-–—](?![-–—])/g;

/** Corda de tablatura colada ao nome dela, como em `E-------`. */
const STRING_DASHES = /[-–—]{2,}/;
/** Sinais soltos entre acordes, como em `G / D`, `: G D`, `G . . .` e `G , D`. */
const LOOSE_SEPARATOR = /^(?:[/:%,]|\.+|\*+)$/;
/** Parêntese que fecha o grupo ou asterisco de uma observação, colado depois do acorde. */
const TRAILING_SIGN = /[)*]$/;

const count = (text: string, character: string) => text.split(character).length - 1;

/** Onde acaba o acorde e começam os sinais colados nele; o `)` de `G7(9)` é do acorde. */
function chordEnd(text: string): number {
  let end = text.length;
  while (TRAILING_SIGN.test(text.slice(0, end))) {
    const chord = text.slice(0, end);
    if (chord.endsWith(')') && count(chord, ')') <= count(chord, '(')) break;
    end -= 1;
  }
  return end;
}

/** O acorde e, à parte, cada sinal colado depois dele. */
function splitTrailingSigns(mark: Mark): Mark[] {
  if (mark.kind !== 'chord') return [mark];
  const end = chordEnd(mark.text);
  const signs = [...mark.text.slice(end)].map((text, index): Mark => ({
    text,
    column: mark.column + end + index,
    kind: 'bar',
  }));
  return [{ ...mark, text: mark.text.slice(0, end) }, ...signs];
}

/** O tipo da palavra, aceitando sinais colados depois do acorde. */
function pieceKind(text: string): Mark['kind'] | null {
  return markKind(text) ?? (markKind(text.slice(0, chordEnd(text))) === 'chord' ? 'chord' : null);
}

/** Os pedaços da palavra, com os separadores à parte. */
function splitWord(word: string, column: number): Mark[] | null {
  if (LOOSE_SEPARATOR.test(word)) return [{ text: word, column, kind: 'bar' }];
  const kind = pieceKind(word);
  if (kind) return [{ text: word, column, kind }];
  const marks: Mark[] = [];
  let start = 0;
  function takeChord(end: number) {
    const text = word.slice(start, end);
    if (text === '') return true;
    const kind = pieceKind(text);
    if (kind) marks.push({ text, column: column + start, kind });
    return kind !== null;
  }
  for (const { 0: separator, index } of word.matchAll(SEPARATOR)) {
    // Dentro do acorde, como em `G7(9)`, o parêntese é do sufixo.
    if (separator === '(' && index !== start) continue;
    if (!takeChord(index)) return null;
    marks.push({ text: separator, column: column + index, kind: 'bar' });
    start = index + separator.length;
  }
  return takeChord(word.length) ? marks : null;
}

/**
 * Linha de acordes que também aceita `(G D)`, `G - D`, `|G|D|` e `G*`, com os separadores colados
 * ou não. Uma palavra que não é acorde torna a linha letra, e a pauta de tablatura fica de fora.
 */
export function parseSeparatedChordLine(line: string): readonly Mark[] | null {
  if (STRING_DASHES.test(line)) return null;
  const plain = parseChordLine(line);
  if (plain) return plain.flatMap(splitTrailingSigns);
  if (isNamedTabStaff(line)) return null;
  const marks: Mark[] = [];
  for (const { 0: word, index } of line.matchAll(/\S+/g)) {
    const pieces = splitWord(word, index);
    if (!pieces) return null;
    marks.push(...pieces);
  }
  return marks.some(({ kind }) => kind === 'chord') ? marks.flatMap(splitTrailingSigns) : null;
}
