import { isNamedTabStaff } from '../riffs/tab-staff';
import { markKind, parseChordLine, type Mark } from './chord-line';

/** Barra, parêntese que abre um grupo ou traço único entre acordes; vários traços são de pauta. */
const SEPARATOR = /\|+|\(|(?<![-–—])[-–—](?![-–—])/g;

/** Os pedaços da palavra, com os separadores à parte; o `)` final já faz parte do sufixo. */
function splitWord(word: string, column: number): Mark[] | null {
  const kind = markKind(word);
  if (kind) return [{ text: word, column, kind }];
  const marks: Mark[] = [];
  let start = 0;
  function takeChord(end: number) {
    const text = word.slice(start, end);
    if (text === '') return true;
    const pieceKind = markKind(text);
    if (pieceKind) marks.push({ text, column: column + start, kind: pieceKind });
    return pieceKind !== null;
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
 * Linha de acordes que também aceita `(G D)`, `G - D` e `|G|D|`, com os separadores colados ou
 * não. Uma palavra que não é acorde torna a linha letra, e a pauta de tablatura fica de fora.
 */
export function parseSeparatedChordLine(line: string): readonly Mark[] | null {
  const plain = parseChordLine(line);
  if (plain || isNamedTabStaff(line)) return plain;
  const marks: Mark[] = [];
  for (const { 0: word, index } of line.matchAll(/\S+/g)) {
    const pieces = splitWord(word, index);
    if (!pieces) return null;
    marks.push(...pieces);
  }
  return marks.some(({ kind }) => kind === 'chord') ? marks : null;
}
