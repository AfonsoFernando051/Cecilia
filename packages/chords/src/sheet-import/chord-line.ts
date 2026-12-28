import { parseChord } from '../chord';
import { NO_CHORD_ANNOTATIONS } from '../no-chord';

/** Palavra de uma linha com a coluna em que começa. */
interface Token {
  readonly text: string;
  readonly column: number;
}

/** Marca de uma linha de acordes: o acorde, a repetição `(2x)` ou a barra `|`. */
export interface Mark extends Token {
  readonly kind: 'chord' | 'repeat' | 'bar';
}

const TOKEN_PATTERN = /\S+/g;
const REPEAT_MARK = /^\(?(?:\d+x|x\d+)\)?$/i;
/** Barras e parênteses soltos: separam os acordes e não entram na letra. */
const BAR_MARK = /^(?:\|+|[()])$/;

function tokenize(line: string): Token[] {
  return [...line.matchAll(TOKEN_PATTERN)].map((match) => ({
    text: match[0],
    column: match.index,
  }));
}

export function markKind(text: string): Mark['kind'] | null {
  if (parseChord(text) !== null || NO_CHORD_ANNOTATIONS.has(text)) return 'chord';
  if (REPEAT_MARK.test(text)) return 'repeat';
  if (BAR_MARK.test(text)) return 'bar';
  return null;
}

/** Linha só de marcas, com ao menos um acorde; qualquer outra palavra a torna letra. */
export function parseChordLine(line: string): readonly Mark[] | null {
  const marks: Mark[] = [];
  for (const token of tokenize(line)) {
    const kind = markKind(token.text);
    if (kind === null) return null;
    marks.push({ ...token, kind });
  }
  return marks.some((mark) => mark.kind === 'chord') ? marks : null;
}
