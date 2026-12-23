import { describe, expect, it } from 'vitest';
import {
  artistCredit,
  cleanArtistNames,
  findArtists,
  MAX_SONG_ARTISTS,
  splitArtistCredit,
} from './artists';

const artists = [
  { id: 'a1', name: 'Grupo Exemplo', songCount: 4 },
  { id: 'a2', name: 'Ágape Fictício', songCount: 1 },
  { id: 'a3', name: 'Coro de Teste', songCount: 2 },
  { id: 'a4', name: 'grupo exemplo ii', songCount: 3 },
];

describe('findArtists', () => {
  it('finds a name by the start of its words, not by a piece inside a word', () => {
    const names = [
      { id: 'b1', name: 'Monsenhor Jonas Abib', songCount: 92 },
      { id: 'b2', name: 'Servos do Senhor', songCount: 3 },
      { id: 'b3', name: 'Senhorinhas da Paróquia', songCount: 1 },
    ];

    // A palavra inteira vem antes da palavra que só começa pelo termo.
    expect(findArtists(names, 'senhor').map((artist) => artist.name)).toEqual([
      'Servos do Senhor',
      'Senhorinhas da Paróquia',
    ]);
    expect(findArtists(names, 'jon').map((artist) => artist.name)).toEqual([
      'Monsenhor Jonas Abib',
    ]);
  });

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

  it('keeps the id and the number of songs of each artist', () => {
    expect(findArtists(artists, 'coro')).toEqual([
      { id: 'a3', name: 'Coro de Teste', songCount: 2 },
    ]);
  });

  it('finds nothing when no name matches', () => {
    expect(findArtists(artists, 'inexistente')).toEqual([]);
  });
});

describe('cleanArtistNames', () => {
  it('trims the names, drops the empty ones and keeps the order', () => {
    expect(cleanArtistNames(['  Coro de Teste ', '', '   ', 'Grupo Exemplo'])).toEqual([
      'Coro de Teste',
      'Grupo Exemplo',
    ]);
  });

  it('keeps one of the names that differ only by case, accents or spaces', () => {
    expect(cleanArtistNames(['Ágape Fictício', 'agape  fictício', 'AGAPE FICTICIO'])).toEqual([
      'Ágape Fictício',
    ]);
  });

  it('squeezes the spaces inside a name', () => {
    expect(cleanArtistNames(['Coro   de   Teste'])).toEqual(['Coro de Teste']);
  });
});

describe('artistCredit', () => {
  it('joins the names with a slash', () => {
    expect(artistCredit(['Coro de Teste', 'Grupo Exemplo'])).toBe('Coro de Teste / Grupo Exemplo');
    expect(artistCredit(['Grupo Exemplo'])).toBe('Grupo Exemplo');
  });

  it('allows up to five artists in a song', () => {
    expect(MAX_SONG_ARTISTS).toBe(5);
  });
});

describe('splitArtistCredit', () => {
  it('splits a credit at slashes and semicolons, cleaning each name', () => {
    expect(splitArtistCredit('Coro de Teste / Grupo  Exemplo; Dupla Nova')).toEqual([
      'Coro de Teste',
      'Grupo Exemplo',
      'Dupla Nova',
    ]);
  });

  it('keeps a single name whole, including " e " and "&"', () => {
    expect(splitArtistCredit('Pedro e Paulo')).toEqual(['Pedro e Paulo']);
    expect(splitArtistCredit('Ana & Bia')).toEqual(['Ana & Bia']);
  });

  it('gives no name for an empty credit and keeps at most the limit', () => {
    expect(splitArtistCredit(' / ; ')).toEqual([]);
    expect(splitArtistCredit('A/B/C/D/E/F/G')).toHaveLength(MAX_SONG_ARTISTS);
  });
});
