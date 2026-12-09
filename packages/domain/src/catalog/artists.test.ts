import { describe, expect, it } from 'vitest';
import { findArtists } from './artists';

const artists = [
  { name: 'Grupo Exemplo', songCount: 4 },
  { name: 'Ágape Fictício', songCount: 1 },
  { name: 'Coro de Teste', songCount: 2 },
  { name: 'grupo exemplo ii', songCount: 3 },
];

describe('findArtists', () => {
  it('lists every artist when there is no query, ordered by name without accents or case', () => {
    expect(findArtists(artists, '').map((artist) => artist.name)).toEqual([
      'Ágape Fictício',
      'Coro de Teste',
      'Grupo Exemplo',
      'grupo exemplo ii',
    ]);
  });

  it('keeps the artists whose name contains the query, ignoring case and accents', () => {
    expect(findArtists(artists, '  AGAPE ').map((artist) => artist.name)).toEqual([
      'Ágape Fictício',
    ]);
    expect(findArtists(artists, 'grupo').map((artist) => artist.name)).toEqual([
      'Grupo Exemplo',
      'grupo exemplo ii',
    ]);
  });

  it('keeps the number of songs of each artist', () => {
    expect(findArtists(artists, 'coro')).toEqual([{ name: 'Coro de Teste', songCount: 2 }]);
  });

  it('finds nothing when no name matches', () => {
    expect(findArtists(artists, 'inexistente')).toEqual([]);
  });
});
