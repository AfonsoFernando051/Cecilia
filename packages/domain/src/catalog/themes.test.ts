import { describe, expect, it } from 'vitest';
import { SONG_THEMES } from './themes';

describe('SONG_THEMES', () => {
  it('lists the categories of a song for the retreats, in the order the app shows them', () => {
    expect(SONG_THEMES).toEqual(['animation', 'adoration', 'moments', 'holy_spirit', 'our_lady']);
  });
});
