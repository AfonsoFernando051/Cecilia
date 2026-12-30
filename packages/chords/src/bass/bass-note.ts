import { NOTE_PATTERN } from '../note';
import type { ChordSymbol } from '../types';

/** O acorde como está escrito, dividido em volta da nota que o baixo toca. */
export interface BassNoteParts {
  readonly before: string;
  readonly note: string;
  readonly after: string;
}

const LEADING_NOTE = new RegExp(`^${NOTE_PATTERN}`);

/** Em C/E, o baixo toca E; em Am7, A. `null` quando não é um acorde, como em N.C. */
export function bassNoteParts(symbol: ChordSymbol): BassNoteParts | null {
  if (symbol.kind !== 'chord') return null;
  const { text, chord } = symbol;
  // Só com baixo escrito a última barra é a dele: em C6/9 ela é do sufixo.
  const start = chord.bass === null ? 0 : text.lastIndexOf('/') + 1;
  const note = LEADING_NOTE.exec(text.slice(start))?.[0];
  if (note === undefined) return null;
  return { before: text.slice(0, start), note, after: text.slice(start + note.length) };
}
