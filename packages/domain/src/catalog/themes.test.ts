import { describe, expect, it } from 'vitest';
import { keepMassOnlyTags, SONG_THEMES } from './themes';

describe('SONG_THEMES', () => {
  it('lists the categories of a song, Mass first, in the order the app shows them', () => {
    expect(SONG_THEMES).toEqual([
      'mass',
      'animation',
      'adoration',
      'moments',
      'holy_spirit',
      'our_lady',
    ]);
  });
});

describe('keepMassOnlyTags', () => {
  const marked = {
    moments: ['entrance'],
    seasons: ['advent'],
    themes: ['mass', 'adoration'],
  } as const;

  it('keeps the moments and seasons of a song of the Mass', () => {
    expect(keepMassOnlyTags(marked)).toEqual(marked);
  });

  it('drops the moments and seasons of a song that is not of the Mass, keeping its categories', () => {
    expect(keepMassOnlyTags({ ...marked, themes: ['adoration'] })).toEqual({
      moments: [],
      seasons: [],
      themes: ['adoration'],
    });
    expect(keepMassOnlyTags({ ...marked, themes: [] })).toMatchObject({ moments: [], seasons: [] });
  });
});
