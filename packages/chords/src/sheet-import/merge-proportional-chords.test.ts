import { describe, expect, it } from 'vitest';
import { convertChordSheet } from './convert-chord-sheet';
import { mergeProportionalChords } from './merge-proportional-chords';

const merge = (...lines: string[]) => mergeProportionalChords(lines.join('\n'));

describe('mergeProportionalChords', () => {
  it('puts each chord on the syllable drawn below it, not on the same column', () => {
    // No YouTube o espaço é bem mais estreito que a letra: 24 espaços cobrem ~13 letras.
    expect(merge('G' + ' '.repeat(24) + 'D', 'Luz que brilha no caminho')).toBe(
      '[G]Luz que brilha [D]no caminho',
    );
  });

  it('breaks the word at the syllable', () => {
    expect(merge(' '.repeat(5) + 'C', 'caminho')).toBe('ca[C]minho');
  });

  it('keeps in order two chords over the same syllable', () => {
    expect(merge('G D', 'Luz')).toBe('[G][D]Luz');
  });

  it('leaves after the lyric the chords drawn past its end, and the repeat mark', () => {
    expect(merge('G' + ' '.repeat(60) + 'D (2x)', 'Luz')).toBe('[G]Luz [D] (2x)');
  });

  it('accepts chords between parentheses', () => {
    expect(merge('(G)', 'Luz')).toBe('[G]Luz');
    expect(convertChordSheet(merge('(G  D)', '', 'Luz')).chordPro).toBe('[G] [D]\n\nLuz');
  });

  it('does not put chords over a section label, a blank line or other chords', () => {
    expect(merge('G D', 'Refrão:', 'C', '', 'Am', 'Em', 'Luz')).toBe(
      ['G D', 'Refrão:', 'C', '', 'Am', '[Em]Luz'].join('\n'),
    );
  });

  it('produces text that the converter reads', () => {
    expect(convertChordSheet(merge('Refrão:', 'G', 'Luz {do} dia')).chordPro).toBe(
      '{start_of_chorus: Refrão}\n[G]Luz (do) dia\n{end_of_chorus}',
    );
  });
});
