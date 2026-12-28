import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { listAt, pageNumber, pathOf } from './list-address';

const filters = [
  ...LITURGICAL_MOMENTS.map((moment) => ({ moment })),
  ...LITURGICAL_SEASONS.map((season) => ({ season })),
];

describe('the address of a song list', () => {
  it('uses the words people search for', () => {
    expect(pathOf({ moment: 'gospel_acclamation' })).toBe('/musicas/aclamacao-ao-evangelho');
    expect(pathOf({ season: 'ordinary' })).toBe('/musicas/tempo-comum');
    expect(pathOf({ moment: 'entrance' }, 1)).toBe('/musicas/entrada');
    expect(pathOf({ moment: 'entrance' }, 3)).toBe('/musicas/entrada?pagina=3');
  });

  it('leads each moment and season to its own list', () => {
    expect(new Set(filters.map((filter) => pathOf(filter))).size).toBe(filters.length);
    for (const filter of filters)
      expect(listAt(pathOf(filter).replace('/musicas/', ''))).toEqual(filter);
  });

  it.each(['entrance', 'constructor', '', 'Entrada'])('does not know "%s"', (slug) => {
    expect(listAt(slug)).toBeNull();
  });

  it('reads the page, and refuses what is not a page', () => {
    expect(pageNumber(undefined)).toBe(1);
    expect(pageNumber('2')).toBe(2);
    for (const wrong of ['0', '-1', '1.5', 'x', '', '99999', ['1', '2']])
      expect(pageNumber(wrong)).toBeNull();
  });
});
