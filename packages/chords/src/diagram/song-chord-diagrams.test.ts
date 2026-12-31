import { describe, expect, it } from 'vitest';
import { parseChordPro } from '../parser';
import { withNextShape } from './chosen-shapes';
import { songChordDiagrams } from './song-chord-diagrams';

describe('songChordDiagrams', () => {
  it('lista cada acorde uma vez, na ordem em que aparece', () => {
    const song = parseChordPro('[G]Lá [C]lá [G]lá [D]lá\n[C]Fim');
    expect(songChordDiagrams(song).map((entry) => entry.name)).toEqual(['G', 'C', 'D']);
  });

  it('percorre todas as seções', () => {
    const song = parseChordPro(
      '{start_of_verse}\n[Am]Um\n{end_of_verse}\n{start_of_chorus}\n[F]Dois\n{end_of_chorus}',
    );
    expect(songChordDiagrams(song).map((entry) => entry.name)).toEqual(['Am', 'F']);
  });

  it('trata o mesmo nome escrito de outro jeito como acordes diferentes', () => {
    const song = parseChordPro('[C]a [C/G]b');
    expect(songChordDiagrams(song).map((entry) => entry.name)).toEqual(['C', 'C/G']);
  });

  it('ignora anotações que não são acordes', () => {
    const song = parseChordPro('[N.C.]fim [Em]fim');
    expect(songChordDiagrams(song).map((entry) => entry.name)).toEqual(['Em']);
  });

  it('pula o acorde sem desenho conhecido', () => {
    const song = parseChordPro('[C]a [Calt]b [G]c');
    expect(songChordDiagrams(song).map((entry) => entry.name)).toEqual(['C', 'G']);
  });

  it('devolve lista vazia para música sem acordes', () => {
    expect(songChordDiagrams(parseChordPro('Só letra'))).toEqual([]);
  });

  it('traz a forma escolhida de cada acorde e qual delas é (BR86)', () => {
    const song = parseChordPro('[E]a [A]b');
    const [e] = songChordDiagrams(song);
    if (!e) throw new Error('sem desenho');

    const [chosen, other] = songChordDiagrams(song, withNextShape(e.chord, {}));

    expect(e).toMatchObject({ shapeNumber: 1, shapeCount: 5 });
    expect(chosen).toMatchObject({ name: 'E', shapeNumber: 2, shapeCount: 5 });
    expect(chosen?.diagram).not.toEqual(e.diagram);
    expect(other).toMatchObject({ name: 'A', shapeNumber: 1 });
  });
});
