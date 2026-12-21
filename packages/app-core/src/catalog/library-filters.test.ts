import { describe, expect, it } from 'vitest';
import {
  changeFilters,
  isFiltered,
  NO_FILTERS,
  onlyMassMarks,
  showsResults,
} from './library-filters';

describe('onlyMassMarks', () => {
  it('keeps the moment and the season of the Mass', () => {
    const mass = { ...NO_FILTERS, theme: 'mass', moment: 'final', season: 'lent' } as const;

    expect(onlyMassMarks(mass)).toEqual(mass);
  });

  it('drops the moment and the season outside the Mass category (BR23)', () => {
    expect(
      onlyMassMarks({ ...NO_FILTERS, theme: 'adoration', moment: 'final', season: 'lent' }),
    ).toEqual({ ...NO_FILTERS, theme: 'adoration' });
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

describe('searchIn', () => {
  it('starts with songs and artists together', () => {
    expect(NO_FILTERS.searchIn).toBe('all');
  });

  it('goes back to both when the search is cleared, since without text there is no artist', () => {
    const artists = { ...NO_FILTERS, query: 'luz', searchIn: 'artists' } as const;

    expect(changeFilters(artists, { query: 'paz' }).searchIn).toBe('artists');
    expect(changeFilters(artists, { query: '' }).searchIn).toBe('all');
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

describe('isFiltered', () => {
  it('is false for the whole catalog, on any page', () => {
    expect(isFiltered({ ...NO_FILTERS, all: true, page: 2 })).toBe(false);
    expect(isFiltered({ ...NO_FILTERS, query: '  ' })).toBe(false);
  });

  it.each([
    { query: 'luz' },
    { theme: 'mass' as const },
    { theme: 'mass' as const, moment: 'final' as const },
    { theme: 'mass' as const, season: 'lent' as const },
  ])('is true for %o', (change) => {
    expect(isFiltered({ ...NO_FILTERS, ...change })).toBe(true);
  });
});
