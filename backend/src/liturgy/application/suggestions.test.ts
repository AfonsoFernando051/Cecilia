import type { CatalogSong, LiturgicalMoment } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import type { PublishedSongs } from './ports';
import { Suggestions } from './suggestions';

const song = (id: string, moment: LiturgicalMoment, seasons: CatalogSong['tags']['seasons']) =>
  ({
    id,
    title: `Música fictícia ${id}`,
    artist: 'Autor fictício',
    artists: [],
    status: 'published',
    links: { youtube: null, spotify: null },
    tags: { moments: [moment], seasons, themes: [], genres: [], celebrations: [] },
  }) satisfies CatalogSong;

const suggestionsFrom = (...songs: CatalogSong[]) => {
  const catalog: PublishedSongs = {
    songsForMoment: async (moment) => songs.filter((each) => each.tags.moments.includes(moment)),
  };
  return new Suggestions(catalog);
};

const ids = async (suggestions: Suggestions, moment: LiturgicalMoment, date: string) =>
  (await suggestions.forMoment(moment, date)).map((each) => each.song.id);

describe('Suggestions', () => {
  const seasonal = suggestionsFrom(
    song('lent', 'entrance', ['lent']),
    song('easter', 'entrance', ['easter']),
  );

  it('keeps the songs of the season of the date', async () => {
    expect(await ids(seasonal, 'entrance', '2027-02-14')).toEqual(['lent']);
  });

  it('suggests no Gloria in Lent (BR08)', async () => {
    const gloria = suggestionsFrom(song('g', 'gloria', []));

    expect(await ids(gloria, 'gloria', '2027-02-14')).toEqual([]);
    expect(await ids(gloria, 'gloria', '2027-06-06')).toEqual(['g']);
  });

  it('does not filter by season outside the years the calendar is computed for', async () => {
    expect((await ids(seasonal, 'entrance', '2207-02-14')).sort()).toEqual(['easter', 'lent']);
  });
});
