import { ptBR as t } from '@missa/i18n';
import { describe, expect, it } from 'vitest';
import {
  chooseSongLabel,
  distinguishSongs,
  previewLabels,
  songFactsLine,
} from './song-distinctions';

const song = (id: string, title: string, artist: string, key?: string, revision = 1) => ({
  id,
  title,
  artist,
  ...(key ? { current: { originalKey: key, revision } } : {}),
});

const unique = song('u', 'Canção Única', 'Autor Um', 'E');
const byOne = song('a', 'Canção Fictícia', 'Autor Um', 'G');
const byTwo = song('b', 'Canção Fictícia', 'Autor Dois', 'G');

describe('distinguishSongs', () => {
  it('adds nothing to a song whose title is unique in the list', () => {
    const shown = distinguishSongs([unique]);

    expect(shown.get('u')).toEqual({
      artist: null,
      kind: null,
      version: null,
      option: null,
      preview: false,
    });
    expect(chooseSongLabel(unique, shown.get('u'), t)).toBe('Escolher Canção Única');
    expect(songFactsLine(shown.get('u'), t)).toBeNull();
  });

  it('names the artist when another song has the same title', () => {
    const shown = distinguishSongs([byOne, byTwo]);

    expect(chooseSongLabel(byOne, shown.get('a'), t)).toBe('Escolher Canção Fictícia, de Autor Um');
    expect(chooseSongLabel(byTwo, shown.get('b'), t)).toBe(
      'Escolher Canção Fictícia, de Autor Dois',
    );
    expect(songFactsLine(shown.get('a'), t)).toBeNull();
  });

  it('tells songs with the same title and artist apart by key and version', () => {
    const inG = song('t1', 'Barco Fictício', 'Autor Um', 'G');
    const inC = song('t2', 'Barco Fictício', 'Autor Um', 'C');
    const shown = distinguishSongs([inG, inC]);

    expect(chooseSongLabel(inG, shown.get('t1'), t)).toBe(
      'Escolher Barco Fictício, de Autor Um, revisão 1, tom G',
    );
    expect(chooseSongLabel(inC, shown.get('t2'), t)).toBe(
      'Escolher Barco Fictício, de Autor Um, revisão 1, tom C',
    );
    expect(songFactsLine(shown.get('t1'), t)).toBe('Revisão 1 · tom G');
    expect(shown.get('t1')?.preview).toBe(false);
  });

  it('numbers them and offers a preview when key and version coincide', () => {
    const first = song('t1', 'Barco Fictício', 'Autor Um', 'D', 2);
    const second = song('t2', 'Barco Fictício', 'Autor Um', 'D', 2);
    const shown = distinguishSongs([first, second]);

    expect(chooseSongLabel(first, shown.get('t1'), t)).toBe(
      'Escolher Barco Fictício, de Autor Um, revisão 2, tom D, opção 1 de 2',
    );
    expect(chooseSongLabel(second, shown.get('t2'), t)).toBe(
      'Escolher Barco Fictício, de Autor Um, revisão 2, tom D, opção 2 de 2',
    );
    expect(songFactsLine(shown.get('t2'), t)).toBe('Revisão 2 · tom D · opção 2 de 2');
    expect(shown.get('t1')?.preview).toBe(true);
    expect(previewLabels(first, shown.get('t1'), t)).toEqual({
      toggle: 'Ver prévia de Barco Fictício, de Autor Um, revisão 2, tom D, opção 1 de 2',
      region: 'Prévia da cifra de Barco Fictício, de Autor Um, revisão 2, tom D, opção 1 de 2',
    });
  });

  it('numbers them and offers a preview when the list does not say key and version', () => {
    const first = song('t1', 'Barco Fictício', 'Autor Um');
    const second = song('t2', 'Barco Fictício', 'Autor Um', 'G');
    const shown = distinguishSongs([first, second]);

    expect(chooseSongLabel(first, shown.get('t1'), t)).toBe(
      'Escolher Barco Fictício, de Autor Um, opção 1 de 2',
    );
    expect(chooseSongLabel(second, shown.get('t2'), t)).toBe(
      'Escolher Barco Fictício, de Autor Um, revisão 1, tom G, opção 2 de 2',
    );
    expect(shown.get('t1')?.preview).toBe(true);
    expect(shown.get('t2')?.preview).toBe(true);
  });

  it('says which one is the simplified, with no preview needed (BR58)', () => {
    const main = song('m', 'Barco Fictício', 'Autor Um', 'G');
    const simplified = {
      ...song('s', 'Barco Fictício', 'Autor Um', 'G'),
      versionOf: { kind: 'simplified' as const, main },
    };
    const shown = distinguishSongs([main, simplified]);

    expect(chooseSongLabel(main, shown.get('m'), t)).toBe(
      'Escolher Barco Fictício, de Autor Um, revisão 1, tom G',
    );
    expect(chooseSongLabel(simplified, shown.get('s'), t)).toBe(
      'Escolher Barco Fictício, de Autor Um, versão simplificada, revisão 1, tom G',
    );
    expect(songFactsLine(shown.get('s'), t)).toBe('Versão simplificada · Revisão 1 · tom G');
    expect(shown.get('s')?.preview).toBe(false);
  });

  it('works without a distinction, as for a song outside the list', () => {
    expect(chooseSongLabel(unique, undefined, t)).toBe('Escolher Canção Única');
  });
});
