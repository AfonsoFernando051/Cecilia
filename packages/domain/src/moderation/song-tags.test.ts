import { describe, expect, it } from 'vitest';
import type { CatalogSong } from '../catalog/types';
import { changeSongTags } from './song-tags';

const song: CatalogSong = {
  id: 's1',
  title: 'Canção fictícia',
  artist: 'Autor fictício',
  artists: [],
  status: 'published',
  tags: {
    moments: ['entrance', 'final'],
    seasons: [],
    themes: [],
    celebrations: ['Festa fictícia'],
  },
  links: { youtube: null, spotify: null },
};

describe('changeSongTags', () => {
  it('replaces moments and seasons, in the order of the liturgy and without repeats', () => {
    const input = {
      moments: ['communion', 'entrance', 'communion'],
      seasons: ['lent', 'advent'],
      themes: [],
    };

    expect(changeSongTags(song, input as never)).toEqual({
      ok: true,
      value: {
        moments: ['entrance', 'communion'],
        seasons: ['advent', 'lent'],
        themes: [],
        celebrations: ['Festa fictícia'],
      },
    });
  });

  it('has nothing to save when the same ones come in another order', () => {
    expect(
      changeSongTags(song, { moments: ['final', 'entrance'], seasons: [], themes: [] }),
    ).toEqual({
      ok: true,
      value: null,
    });
  });

  it('sets the themes of the song, in the order of the catalog and without repeats', () => {
    const input = {
      moments: ['entrance', 'final'],
      seasons: [],
      themes: ['our_lady', 'adoration', 'our_lady'],
    };

    expect(changeSongTags(song, input as never)).toEqual({
      ok: true,
      value: {
        moments: ['entrance', 'final'],
        seasons: [],
        themes: ['adoration', 'our_lady'],
        celebrations: ['Festa fictícia'],
      },
    });
  });

  it('removes the themes a song had', () => {
    const themed = { ...song, tags: { ...song.tags, themes: ['animation' as const] } };

    expect(
      changeSongTags(themed, { moments: ['entrance', 'final'], seasons: [], themes: [] }),
    ).toEqual({
      ok: true,
      value: { ...song.tags, themes: [] },
    });
  });

  it('has something to save when only the themes changed', () => {
    const result = changeSongTags(song, {
      moments: ['entrance', 'final'],
      seasons: [],
      themes: ['holy_spirit'],
    });

    expect(result.ok && result.value?.themes).toEqual(['holy_spirit']);
  });

  it('refuses a song that was taken down', () => {
    const removed = { ...song, status: 'removed' as const };

    expect(changeSongTags(removed, { moments: [], seasons: [], themes: [] })).toEqual({
      ok: false,
      error: 'song-removed',
    });
  });
});
