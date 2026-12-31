import { describe, expect, it } from 'vitest';
import type { CatalogSong } from '../catalog/types';
import { changeSongTags, proposedSongTags } from './song-tags';

const song: CatalogSong = {
  id: 's1',
  title: 'Canção fictícia',
  artist: 'Autor fictício',
  artists: [],
  status: 'published',
  tags: {
    moments: ['entrance', 'final'],
    seasons: [],
    themes: ['mass'],
    genres: [],
    celebrations: ['Festa fictícia'],
  },
  links: { youtube: null, spotify: null },
};

describe('changeSongTags', () => {
  it('replaces moments and seasons, in the order of the liturgy and without repeats', () => {
    const input = {
      moments: ['communion', 'entrance', 'communion'],
      seasons: ['lent', 'advent'],
      themes: ['mass'],
    };

    expect(changeSongTags(song, input as never)).toEqual({
      ok: true,
      value: {
        moments: ['entrance', 'communion'],
        seasons: ['advent', 'lent'],
        themes: ['mass'],
        genres: [],
        celebrations: ['Festa fictícia'],
      },
    });
  });

  it('has nothing to save when the same ones come in another order', () => {
    expect(
      changeSongTags(song, { moments: ['final', 'entrance'], seasons: [], themes: ['mass'] }),
    ).toEqual({
      ok: true,
      value: null,
    });
  });

  it('sets the themes of the song, in the order of the catalog and without repeats', () => {
    const input = {
      moments: ['entrance', 'final'],
      seasons: [],
      themes: ['our_lady', 'mass', 'adoration', 'our_lady'],
    };

    expect(changeSongTags(song, input as never)).toEqual({
      ok: true,
      value: {
        moments: ['entrance', 'final'],
        seasons: [],
        themes: ['mass', 'adoration', 'our_lady'],
        genres: [],
        celebrations: ['Festa fictícia'],
      },
    });
  });

  it('removes the themes a song had', () => {
    const themed = {
      ...song,
      tags: { ...song.tags, themes: ['mass' as const, 'animation' as const] },
    };

    expect(
      changeSongTags(themed, { moments: ['entrance', 'final'], seasons: [], themes: ['mass'] }),
    ).toEqual({
      ok: true,
      value: { ...song.tags, themes: ['mass'] },
    });
  });

  it('has something to save when only the themes changed', () => {
    const result = changeSongTags(song, {
      moments: ['entrance', 'final'],
      seasons: [],
      themes: ['mass', 'holy_spirit'],
    });

    expect(result.ok && result.value?.themes).toEqual(['mass', 'holy_spirit']);
  });

  it('drops moments and seasons from a song that is not marked as Mass', () => {
    const result = changeSongTags(song, {
      moments: ['entrance'],
      seasons: ['lent'],
      themes: ['adoration'],
    });

    expect(result.ok && result.value).toMatchObject({
      moments: [],
      seasons: [],
      themes: ['adoration'],
    });
  });

  it('leaves only the fellowship category when it comes with others, moments or seasons (BR29)', () => {
    const result = changeSongTags(song, {
      moments: ['entrance'],
      seasons: ['lent'],
      themes: ['mass', 'fellowship', 'adoration'],
    });

    expect(result.ok && result.value).toMatchObject({
      moments: [],
      seasons: [],
      themes: ['fellowship'],
    });
  });

  it('refuses a song that was taken down', () => {
    const removed = { ...song, status: 'removed' as const };

    expect(changeSongTags(removed, { moments: [], seasons: [], themes: [] })).toEqual({
      ok: false,
      error: 'song-removed',
    });
  });
});

describe('proposedSongTags', () => {
  it('keeps what a new version proposes, in order and under the rules of the categories', () => {
    expect(
      proposedSongTags(song, {
        moments: ['communion', 'entrance'],
        seasons: ['lent'],
        themes: ['adoration', 'mass'],
      }),
    ).toEqual({
      moments: ['entrance', 'communion'],
      seasons: ['lent'],
      themes: ['mass', 'adoration'],
      genres: [],
    });
    expect(
      proposedSongTags(song, {
        moments: ['entrance'],
        seasons: [],
        themes: ['fellowship', 'mass'],
      }),
    ).toEqual({ moments: [], seasons: [], themes: ['fellowship'], genres: [] });
  });

  it('proposes nothing when the tags are the ones the song already has', () => {
    expect(
      proposedSongTags(song, { moments: ['final', 'entrance'], seasons: [], themes: ['mass'] }),
    ).toBeNull();
  });
});

describe('genres of a Resenha/Fraternidade song (BR83)', () => {
  const rock: CatalogSong = {
    ...song,
    tags: { moments: [], seasons: [], themes: ['fellowship'], genres: ['rock'], celebrations: [] },
  };
  const fellowship = { moments: [], seasons: [], themes: ['fellowship'] } as const;

  it('sets them in the order of the catalog and without repeats', () => {
    const result = changeSongTags(rock, {
      ...fellowship,
      genres: ['reggae', 'rock', 'reggae'],
    });

    expect(result.ok && result.value?.genres).toEqual(['rock', 'reggae']);
  });

  it('keeps the ones the song has when an older app does not send them', () => {
    expect(changeSongTags(rock, fellowship)).toEqual({ ok: true, value: null });
    expect(proposedSongTags(rock, fellowship)).toBeNull();
  });

  it('removes them when asked to, or when the song leaves the category', () => {
    const cleared = changeSongTags(rock, { ...fellowship, genres: [] });
    expect(cleared.ok && cleared.value?.genres).toEqual([]);

    const moved = changeSongTags(rock, { ...fellowship, themes: ['adoration'], genres: ['rock'] });
    expect(moved.ok && moved.value).toMatchObject({ themes: ['adoration'], genres: [] });
  });
});
