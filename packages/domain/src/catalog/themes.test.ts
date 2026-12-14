import { describe, expect, it } from 'vitest';
import { editSongTags, normalizeSongTags, SONG_THEMES, type SongTheme } from './themes';

interface Marked {
  readonly moments: readonly string[];
  readonly seasons: readonly string[];
  readonly themes: readonly SongTheme[];
}

describe('SONG_THEMES', () => {
  it('lists the categories of a song, Mass first, in the order the app shows them', () => {
    expect(SONG_THEMES).toEqual([
      'mass',
      'animation',
      'adoration',
      'moments',
      'holy_spirit',
      'our_lady',
      'fellowship',
    ]);
  });
});

describe('normalizeSongTags', () => {
  const marked = {
    moments: ['entrance'],
    seasons: ['advent'],
    themes: ['mass', 'adoration'],
  } as const;

  it('keeps the moments and seasons of a song of the Mass', () => {
    expect(normalizeSongTags(marked)).toEqual(marked);
  });

  it('drops the moments and seasons of a song that is not of the Mass, keeping its categories', () => {
    expect(normalizeSongTags({ ...marked, themes: ['adoration'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['adoration'],
    });
    expect(normalizeSongTags({ ...marked, themes: [] })).toMatchObject({
      moments: [],
      seasons: [],
    });
  });
});

describe('normalizeSongTags, fellowship', () => {
  const marked: Marked = {
    moments: ['entrance'],
    seasons: ['advent'],
    themes: ['mass', 'adoration'],
  };

  it('leaves a fellowship song with no other category, moment or season', () => {
    expect(normalizeSongTags({ ...marked, themes: ['mass', 'adoration', 'fellowship'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['fellowship'],
    });
  });

  it('leaves a song that only has the fellowship category as it is', () => {
    const tags: Marked = { moments: [], seasons: [], themes: ['fellowship'] };
    expect(normalizeSongTags(tags)).toEqual(tags);
  });
});

describe('editSongTags', () => {
  const mass: Marked = {
    moments: ['entrance'],
    seasons: ['advent'],
    themes: ['mass', 'adoration'],
  };
  const fellowship: Marked = { moments: [], seasons: [], themes: ['fellowship'] };

  it('makes a newly marked fellowship category replace the others', () => {
    expect(editSongTags(mass, { themes: ['mass', 'adoration', 'fellowship'] })).toEqual(fellowship);
  });

  it('makes marking another category unmark fellowship', () => {
    expect(editSongTags(fellowship, { themes: ['fellowship', 'adoration'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['adoration'],
    });
  });

  it('keeps the other rules: moments and seasons only with the Mass category', () => {
    expect(editSongTags(mass, { themes: ['adoration'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['adoration'],
    });
    expect(editSongTags(mass, { moments: [] })).toEqual({ ...mass, moments: [] });
  });
});
