import { describe, expect, it } from 'vitest';
import { MAX_QUERY_LENGTH, NO_FILTERS } from '@missa/app-core';
import { libraryHref, parseLibraryFilters } from './library-filters';

const parse = (query: string) => parseLibraryFilters(new URLSearchParams(query));

describe('parseLibraryFilters', () => {
  it('reads the search, the filters and the page from the address', () => {
    expect(parse('q=a+barca&theme=mass&moment=communion&season=lent&page=3')).toEqual({
      query: 'a barca',
      theme: 'mass',
      moment: 'communion',
      season: 'lent',
      genre: '',
      page: 3,
      all: false,
      searchIn: 'all',
    });
  });

  it('reads whether the search shows only songs or only artists', () => {
    expect(parse('q=luz&in=artists').searchIn).toBe('artists');
    expect(parse('q=luz&in=songs').searchIn).toBe('songs');
    expect(parse('q=luz&in=albums').searchIn).toBe('all');
    // Sem texto não há artista: a escolha não vale.
    expect(parse('in=artists').searchIn).toBe('all');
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

describe('genre in the address (BR83)', () => {
  it('is read and written with Resenha/Fraternidade', () => {
    const rock = { ...NO_FILTERS, theme: 'fellowship', genre: 'rock' } as const;

    expect(libraryHref(rock)).toBe('/songs?theme=fellowship&genre=rock');
    expect(parse('theme=fellowship&genre=rock')).toEqual(rock);
  });

  it('is ignored when unknown or outside that category', () => {
    expect(parse('theme=fellowship&genre=polca').genre).toBe('');
    expect(parse('theme=mass&genre=rock').genre).toBe('');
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

  it('writes the choice of songs or artists only when it is not both', () => {
    const artists = { ...NO_FILTERS, query: 'luz', searchIn: 'artists' } as const;

    expect(libraryHref(artists)).toBe('/songs?q=luz&in=artists');
    expect(parse('q=luz&in=artists')).toEqual(artists);
    expect(libraryHref({ ...NO_FILTERS, query: 'luz' })).toBe('/songs?q=luz');
  });

  it('marks the list of the whole catalog', () => {
    expect(libraryHref({ ...NO_FILTERS, all: true })).toBe('/songs?view=all');
  });
});
