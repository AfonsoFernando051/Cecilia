import { describe, expect, it } from 'vitest';
import {
  editSongTags,
  normalizeSongTags,
  SONG_GENRES,
  SONG_THEMES,
  type SongGenre,
  type SongTheme,
} from './themes';

interface Marked {
  readonly moments: readonly string[];
  readonly seasons: readonly string[];
  readonly themes: readonly SongTheme[];
  readonly genres: readonly SongGenre[];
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
  const marked: Marked = {
    moments: ['entrance'],
    seasons: ['advent'],
    themes: ['mass', 'adoration'],
    genres: [],
  };

  it('keeps the moments and seasons of a song of the Mass', () => {
    expect(normalizeSongTags(marked)).toEqual(marked);
  });

  it('drops the moments and seasons of a song that is not of the Mass, keeping its categories', () => {
    expect(normalizeSongTags({ ...marked, themes: ['adoration'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['adoration'],
      genres: [],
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
    genres: [],
  };

  it('leaves a fellowship song with no other category, moment or season', () => {
    expect(normalizeSongTags({ ...marked, themes: ['mass', 'adoration', 'fellowship'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['fellowship'],
      genres: [],
    });
  });

  it('leaves a song that only has the fellowship category as it is', () => {
    const tags: Marked = { moments: [], seasons: [], themes: ['fellowship'], genres: ['rock'] };
    expect(normalizeSongTags(tags)).toEqual(tags);
  });
});

describe('editSongTags', () => {
  const mass: Marked = {
    moments: ['entrance'],
    seasons: ['advent'],
    themes: ['mass', 'adoration'],
    genres: [],
  };
  const fellowship: Marked = { moments: [], seasons: [], themes: ['fellowship'], genres: [] };

  it('makes a newly marked fellowship category replace the others', () => {
    expect(editSongTags(mass, { themes: ['mass', 'adoration', 'fellowship'] })).toEqual(fellowship);
  });

  it('makes marking another category unmark fellowship', () => {
    expect(editSongTags(fellowship, { themes: ['fellowship', 'adoration'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['adoration'],
      genres: [],
    });
  });

  it('keeps the other rules: moments and seasons only with the Mass category', () => {
    expect(editSongTags(mass, { themes: ['adoration'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['adoration'],
      genres: [],
    });
    expect(editSongTags(mass, { moments: [] })).toEqual({ ...mass, moments: [] });
  });
});

describe('genres (BR83)', () => {
  const fellowship: Marked = {
    moments: [],
    seasons: [],
    themes: ['fellowship'],
    genres: ['rock', 'mpb'],
  };

  it('has each genre only once', () => {
    expect(new Set(SONG_GENRES).size).toBe(SONG_GENRES.length);
    expect(SONG_GENRES).toEqual(expect.arrayContaining(['rock', 'sertanejo', 'reggae']));
  });

  it('exist only in Resenha/Fraternidade', () => {
    expect(normalizeSongTags({ ...fellowship, themes: ['mass'] }).genres).toEqual([]);
    expect(normalizeSongTags({ ...fellowship, themes: ['adoration'] }).genres).toEqual([]);
    expect(normalizeSongTags({ ...fellowship, themes: [] }).genres).toEqual([]);
  });

  it('can be marked in a fellowship song, and leave when another category replaces it', () => {
    const ungenred: Marked = { ...fellowship, genres: [] };
    expect(editSongTags(ungenred, { genres: ['reggae'] })).toEqual({
      ...fellowship,
      genres: ['reggae'],
    });
    expect(editSongTags(fellowship, { themes: ['fellowship', 'mass'] }).genres).toEqual([]);
  });
});
