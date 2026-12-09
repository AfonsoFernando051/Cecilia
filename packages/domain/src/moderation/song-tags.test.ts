import { describe, expect, it } from 'vitest';
import type { CatalogSong } from '../catalog/types';
import { changeSongTags } from './song-tags';

const song: CatalogSong = {
  id: 's1',
  title: 'Canção fictícia',
  artist: 'Autor fictício',
  status: 'published',
  tags: { moments: ['entrance', 'final'], seasons: [], celebrations: ['Festa fictícia'] },
  links: { youtube: null, spotify: null },
};

describe('changeSongTags', () => {
  it('replaces moments and seasons, in the order of the liturgy and without repeats', () => {
    const input = { moments: ['communion', 'entrance', 'communion'], seasons: ['lent', 'advent'] };

    expect(changeSongTags(song, input as never)).toEqual({
      ok: true,
      value: {
        moments: ['entrance', 'communion'],
        seasons: ['advent', 'lent'],
        celebrations: ['Festa fictícia'],
      },
    });
  });

  it('has nothing to save when the same ones come in another order', () => {
    expect(changeSongTags(song, { moments: ['final', 'entrance'], seasons: [] })).toEqual({
      ok: true,
      value: null,
    });
  });

  it('refuses a song that was taken down', () => {
    const removed = { ...song, status: 'removed' as const };

    expect(changeSongTags(removed, { moments: [], seasons: [] })).toEqual({
      ok: false,
      error: 'song-removed',
    });
  });
});
