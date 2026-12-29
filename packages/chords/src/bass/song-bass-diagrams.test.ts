import { describe, expect, it } from 'vitest';
import { parseChordPro } from '../parser';
import { songBassDiagrams } from './song-bass-diagrams';

describe('songBassDiagrams', () => {
  it('lista cada acorde uma vez, na ordem, também o que o violão não sabe desenhar', () => {
    const song = parseChordPro('[G]a [Calt]b [N.C.]c [G]d\n[C/E]e');

    expect(songBassDiagrams(song, 'bass-4').map((entry) => entry.name)).toEqual([
      'G',
      'Calt',
      'C/E',
    ]);
  });
});
