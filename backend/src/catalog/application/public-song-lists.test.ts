import type { PublicSong } from '@missa/api-client';
import { describe, expect, it } from 'vitest';
import type { PublicListSearch, PublicSongRepository } from './ports';
import { PublicSongLists } from './public-song-lists';

const song: PublicSong = { title: 'Canção fictícia', artist: 'Autor fictício', originalKey: 'G' };

function lists(tagged: { moments: string[]; seasons: string[] } = { moments: [], seasons: [] }) {
  const searches: PublicListSearch[] = [];
  const repository: PublicSongRepository = {
    publicTags: async () => tagged,
    publicList: async (search) => {
      searches.push(search);
      return { items: [song], total: 101 };
    },
  };
  return { searches, lists: new PublicSongLists(repository) };
}

describe('the song lists open to anyone (RF05)', () => {
  it('names the moments and seasons that have songs, in the order of the Mass and the year', async () => {
    const found = lists({
      moments: ['final', 'entrance', 'communion'],
      seasons: ['easter', 'advent'],
    });

    expect(await found.lists.available()).toEqual({
      moments: ['entrance', 'communion', 'final'],
      seasons: ['advent', 'easter'],
    });
  });

  it('gives one hundred songs a page', async () => {
    const found = lists();

    expect(await found.lists.songs({ moment: 'entrance' }, 2)).toEqual({
      items: [song],
      page: 2,
      pageSize: 100,
      total: 101,
    });
    expect(found.searches).toEqual([{ filter: { moment: 'entrance' }, limit: 100, offset: 100 }]);
  });

  it('treats a page before the first as the first', async () => {
    const found = lists();

    expect((await found.lists.songs({ season: 'lent' }, -3)).page).toBe(1);
    expect(found.searches[0]?.offset).toBe(0);
  });
});
