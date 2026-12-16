import { parseChordPro, type Segment } from '@missa/chords';
import { describe, expect, it } from 'vitest';
import { sheetRows } from './sheet-rows';

function segmentsOf(line: string): readonly Segment[] {
  const [first] = parseChordPro(line).sections[0]?.lines ?? [];
  return first?.kind === 'lyrics' ? first.segments : [];
}

const rows = (line: string, columns: number) =>
  sheetRows(segmentsOf(line), columns).map(({ chords, lyrics }) => [
    chords.trimEnd(),
    lyrics.trimEnd(),
  ]);

describe('chord sheet rows', () => {
  it('puts each chord over the syllable where it comes in', () => {
    expect(rows('[G]Vinde todos, ir[D]mãos', 40)).toEqual([
      [`G${' '.repeat(14)}D`, 'Vinde todos, irmãos'],
    ]);
  });

  it('breaks a long stretch of lyrics at a space, never inside a word', () => {
    expect(rows('[G]Uma linha bem mais comprida que a largura', 20)).toEqual([
      ['G', 'Uma linha bem mais'],
      ['', 'comprida que a'],
      ['', 'largura'],
    ]);
  });

  it('keeps a word that a chord comes into whole, with the chord over it', () => {
    expect(rows('[G]Vinde todos, ir[D]mãos do Senhor fictício', 20)).toEqual([
      [`G${' '.repeat(14)}D`, 'Vinde todos, irmãos'],
      ['', 'do Senhor fictício'],
    ]);
  });

  it('cuts a word only when it is longer than the line', () => {
    expect(rows('[C]Supercalifragilístico', 10)).toEqual([
      ['C', 'Supercalif'],
      ['', 'ragilístic'],
      ['', 'o'],
    ]);
  });
});
