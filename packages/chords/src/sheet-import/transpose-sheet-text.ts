import { formatChord, parseChord, transposeChord } from '../chord';
import { withoutInvisible } from '../invisible-characters';
import type { Spelling } from '../types';
import type { Mark } from './chord-line';
import { parseSectionLabel } from './section-label';
import { parseSeparatedChordLine } from './separated-chord-line';

/** Mantém as colunas da cifra sempre que houver espaço entre as marcas; as coladas seguem coladas. */
function align(line: string, marks: readonly Mark[], shift: (text: string) => string) {
  let result = '';
  let end = 0;
  for (const mark of marks) {
    const gap = line.slice(end, mark.column);
    result +=
      gap === '' || gap.includes('\t')
        ? gap
        : ' '.repeat(Math.max(end === 0 ? 0 : 1, mark.column - result.length));
    result += shift(mark.text);
    end = mark.column + mark.text.length;
  }
  return result + line.slice(end);
}

export function transposeSheetText(source: string, semitones: number, spelling: Spelling) {
  let chordCount = 0;
  function shift(symbol: string) {
    const chord = parseChord(symbol);
    if (!chord) return symbol;
    chordCount++;
    return semitones === 0 ? symbol : formatChord(transposeChord(chord, semitones), spelling);
  }
  function lineText(line: string) {
    const key = /^(\s*(?:tom\s*:\s*|\{key\s*:\s*))([A-G][#b]?m?)(\s*\}?\s*)$/i.exec(line);
    if (key && semitones !== 0) {
      const chord = parseChord(key[2] ?? '');
      if (chord)
        return key[1] + formatChord(transposeChord(chord, semitones), spelling) + (key[3] ?? '');
    }
    if (
      /^\s*(?:#|\{|(?:tom|t[ií]tulo|artista|autor|compositor)\s*:|capo(?:traste)?\s*:|afina[cç][aã]o\s*:)/i.test(
        line,
      )
    )
      return line;
    const label = parseSectionLabel(line, (text) => parseSeparatedChordLine(text) !== null);
    const body = label?.rest ?? line;
    const marks = parseSeparatedChordLine(body);
    if (marks) return line.slice(0, line.length - body.length) + align(body, marks, shift);
    return line.replace(/\[([^[\]]+)\]/g, (_, symbol: string) => '[' + shift(symbol) + ']');
  }
  const text = withoutInvisible(source).replace(/[^\r\n]+/g, lineText);
  return { text: semitones === 0 ? source : text, chordCount };
}
