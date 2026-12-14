import { describe, expect, it } from 'vitest';
import {
  changeFilters,
  libraryHref,
  MAX_QUERY_LENGTH,
  NO_FILTERS,
  parseLibraryFilters,
  showsResults,
} from './library-filters';

const parse = (query: string) => parseLibraryFilters(new URLSearchParams(query));

describe('parseLibraryFilters', () => {
  it('reads the search, the filters and the page from the address', () => {
    expect(parse('q=a+barca&theme=mass&moment=communion&season=lent&page=3')).toEqual({
      query: 'a barca',
      theme: 'mass',
      moment: 'communion',
      season: 'lent',
      page: 3,
      all: false,
    });
  });

  it('ignores values that do not exist', () => {
    expect(parse('theme=rock&page=-2&view=grid')).toEqual(NO_FILTERS);
    expect(parse('theme=mass&moment=intro&season=summer&page=abc')).toEqual({
      ...NO_FILTERS,
      theme: 'mass',
    });
  });

  it('cuts a search longer than the server accepts', () => {
    expect(parse(`q=${'a'.repeat(150)}`).query).toHaveLength(MAX_QUERY_LENGTH);
  });

  it('drops the moment and the season outside the Mass category (BR23)', () => {
    expect(parse('theme=adoration&moment=communion&season=lent')).toEqual({
      ...NO_FILTERS,
      theme: 'adoration',
    });
  });
});

describe('libraryHref', () => {
  it('is the bare library when nothing is chosen', () => {
    expect(libraryHref(NO_FILTERS)).toBe('/songs');
  });

  it('writes only what is chosen, and reads it back', () => {
    const filters = { ...NO_FILTERS, query: 'a barca', theme: 'mass', page: 2 } as const;

    expect(libraryHref(filters)).toBe('/songs?q=a+barca&theme=mass&page=2');
    expect(parse(libraryHref(filters).split('?')[1] ?? '')).toEqual(filters);
  });

  it('marks the list of the whole catalog', () => {
    expect(libraryHref({ ...NO_FILTERS, all: true })).toBe('/songs?view=all');
  });
});

describe('changeFilters', () => {
  it('goes back to the first page', () => {
    expect(changeFilters({ ...NO_FILTERS, page: 4 }, { query: 'luz' }).page).toBe(1);
  });

  it('clears the moment and the season when leaving the Mass', () => {
    const mass = { ...NO_FILTERS, theme: 'mass', moment: 'final', season: 'lent' } as const;

    expect(changeFilters(mass, { theme: 'adoration' })).toEqual({
      ...NO_FILTERS,
      theme: 'adoration',
    });
  });
});

describe('showsResults', () => {
  it('keeps the discovery page while nothing is searched or filtered', () => {
    expect(showsResults(NO_FILTERS)).toBe(false);
    expect(showsResults({ ...NO_FILTERS, query: '   ' })).toBe(false);
  });

  it.each([{ query: 'luz' }, { theme: 'mass' as const }, { page: 2 }, { all: true }])(
    'gives the results the screen for %o',
    (change) => {
      expect(showsResults({ ...NO_FILTERS, ...change })).toBe(true);
    },
  );
});
