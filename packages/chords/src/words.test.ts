import { describe, expect, it } from 'vitest';
import { parseChordPro } from './parser';
import type { Segment } from './types';
import { toWords } from './words';

const segmentsOf = (source: string): readonly Segment[] => {
  const line = parseChordPro(source).sections[0]?.lines[0];
  if (line?.kind !== 'lyrics') throw new Error('expected lyrics line');
  return line.segments;
};

const shape = (source: string) =>
  toWords(segmentsOf(source)).map((word) =>
    word.map((s) => [s.chord?.text ?? null, s.lyric] as const),
  );

describe('toWords', () => {
  it('splits a line at spaces, keeping the chord on the syllable where it starts', () => {
    expect(shape('[G]Passo a passo')).toEqual([
      [['G', 'Passo ']],
      [[null, 'a ']],
      [[null, 'passo']],
    ]);
  });

  it('keeps a word indivisible when a chord falls in the middle of it', () => {
    expect(shape('cla[Em7]rear o [C]dia')).toEqual([
      [
        [null, 'cla'],
        ['Em7', 'rear '],
      ],
      [[null, 'o ']],
      [['C', 'dia']],
    ]);
  });

  it('keeps leading and repeated spaces without losing text', () => {
    const source = '  [D]Canto  novo  ';
    const text = toWords(segmentsOf(source))
      .flat()
      .map((s) => s.lyric)
      .join('');

    expect(text).toBe('  Canto  novo  ');
  });

  it('turns chord-only segments into their own words', () => {
    expect(shape('[G] [D/F#] [Em]')).toEqual([[['G', ' ']], [['D/F#', ' ']], [['Em', '']]]);
  });

  it('returns no words for no segments', () => {
    expect(toWords([])).toEqual([]);
  });
});
