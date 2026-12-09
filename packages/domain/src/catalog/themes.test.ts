import { describe, expect, it } from 'vitest';
import { SONG_THEMES } from './themes';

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
