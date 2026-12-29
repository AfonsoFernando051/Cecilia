import { describe, expect, it } from 'vitest';
import { parseChordPro } from '../parser';
import type { ChordSymbol } from '../types';
import { bassNoteParts } from './bass-note';

function symbol(text: string): ChordSymbol {
  const line = parseChordPro(`[${text}]lá`).sections[0]?.lines[0];
  const chord = line?.kind === 'lyrics' ? line.segments[0]?.chord : null;
  if (!chord) throw new Error(`sem acorde em ${text}`);
  return chord;
}

describe('bassNoteParts: a nota do baixo dentro do acorde escrito', () => {
  it.each([
    ['Am7', { before: '', note: 'A', after: 'm7' }],
    ['F#m', { before: '', note: 'F#', after: 'm' }],
    ['C/E', { before: 'C/', note: 'E', after: '' }],
    ['D/F#', { before: 'D/', note: 'F#', after: '' }],
    ['C6/9', { before: '', note: 'C', after: '6/9' }],
    ['C6/9/G', { before: 'C6/9/', note: 'G', after: '' }],
  ])('%s', (text, expected) => {
    expect(bassNoteParts(symbol(text))).toEqual(expected);
  });

  it('não vê baixo numa anotação', () => {
    expect(bassNoteParts(symbol('N.C.'))).toBeNull();
  });
});
