import type { ArtistSummary, CatalogSong, SongVersion } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { FixedClock, RecordingTransactions, SequentialIds } from '../../kernel/application/fakes';
import type {
  NewSong,
  NewVersion,
  PublishedSearch,
  ReportRepository,
  SongRepository,
} from './ports';
import { Songs, type SubmissionInput } from './songs';

const viewer = { userId: 'author', isModerator: false };
const submission: SubmissionInput = {
  title: 'Canção fictícia',
  artists: ['Autor fictício'],
  chordPro: '[G]Letra fictícia',
  originalKey: 'G',
  moments: ['entrance'],
};

/** Só o que o envio usa; o resto do repositório tem testes HTTP. */
async function submit(input: SubmissionInput) {
  let inserted: NewSong | undefined;
  const songs = {
    insertSong: async (song: NewSong) => {
      inserted = song;
      return { id: 'song-1' } as CatalogSong;
    },
    insertVersion: async () => undefined,
  } as unknown as SongRepository;
  await new Songs({
    songs,
    reports: {} as ReportRepository,
    transactions: new RecordingTransactions(),
    clock: new FixedClock(new Date('2026-12-08T12:00:00Z')),
    ids: new SequentialIds('report'),
  }).submit(viewer, input);
  return inserted;
}

describe('submitting a song', () => {
  it('stores the credit and the clean names of the artists, in order', async () => {
    const inserted = await submit({
      ...submission,
      artists: ['  Coro   de Teste ', 'grupo exemplo', 'GRUPO  EXEMPLO', ' '],
    });

    expect(inserted).toMatchObject({
      artist: 'Coro de Teste / grupo exemplo',
      artists: ['Coro de Teste', 'grupo exemplo'],
    });
  });

  it.each([
    ['none', []],
    ['only blanks', ['  ', '']],
    ['too many', ['A', 'B', 'C', 'D', 'E', 'F']],
    ['a credit longer than a song can hold', ['A'.repeat(100), 'B'.repeat(100), 'C']],
  ])('refuses a song with %s artist', async (_, artists) => {
    await expect(submit({ ...submission, artists })).rejects.toMatchObject({ kind: 'invalid' });
  });

  it('keeps the moments and liturgical seasons of a Mass song', async () => {
    expect(await submit({ ...submission, seasons: ['advent'], themes: ['mass'] })).toMatchObject({
      moments: ['entrance'],
      seasons: ['advent'],
    });
  });

  it('drops moments and seasons from a song that is not marked as Mass', async () => {
    expect(
      await submit({ ...submission, seasons: ['advent'], themes: ['adoration'] }),
    ).toMatchObject({ moments: [], seasons: [], themes: ['adoration'] });
  });

  it('leaves a fellowship song with only that category, without moments or seasons (BR29)', async () => {
    expect(
      await submit({
        ...submission,
        seasons: ['advent'],
        themes: ['mass', 'adoration', 'fellowship'],
      }),
    ).toMatchObject({ moments: [], seasons: [], themes: ['fellowship'] });
  });

  it('marks no season when none is sent, which means any of them', async () => {
    expect((await submit(submission))?.seasons).toEqual([]);
  });
});

/** Só o que a proposta de nova versão usa. */
async function propose(sheet: Parameters<Songs['propose']>[2]) {
  let inserted: NewVersion | undefined;
  const published: CatalogSong = {
    id: 'song-1',
    title: submission.title,
    artist: 'Autor fictício',
    artists: [],
    status: 'published',
    submittedBy: viewer.userId,
    links: { youtube: null, spotify: null },
    tags: { moments: ['entrance'], seasons: [], themes: ['mass'], genres: [], celebrations: [] },
  };
  const songs = {
    lock: async () => published,
    versionsOf: async () => [{ revision: 1, status: 'published' } as SongVersion],
    insertVersion: async (version: NewVersion) => {
      inserted = version;
      return { id: 'version-2' } as SongVersion;
    },
  } as unknown as SongRepository;
  await new Songs({
    songs,
    reports: {} as ReportRepository,
    transactions: new RecordingTransactions(),
    clock: new FixedClock(new Date('2026-12-08T12:00:00Z')),
    ids: new SequentialIds('report'),
  }).propose(viewer, 'song-1', sheet);
  return inserted;
}

describe('proposing a new version (BR19)', () => {
  const sheet = { chordPro: '[G]Letra fictícia', originalKey: 'G' };
  const YOUTUBE = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

  it('keeps the links proposed with the version, without touching the song', async () => {
    const inserted = await propose({ ...sheet, links: { youtube: ` ${YOUTUBE} ` } });

    expect(inserted?.links).toEqual({ youtube: YOUTUBE, spotify: null });
  });

  it('proposes no link when none is sent', async () => {
    expect((await propose(sheet))?.links).toEqual({ youtube: null, spotify: null });
  });

  it('refuses a link that is not of the service', async () => {
    await expect(propose({ ...sheet, links: { spotify: YOUTUBE } })).rejects.toMatchObject({
      kind: 'invalid',
      message: 'invalid-spotify-link',
    });
  });
});

describe('proposing new tags with a version (BR21)', () => {
  const sheet = { chordPro: '[G]Letra fictícia', originalKey: 'G' };

  it('keeps the proposed tags on the version, in order and under the category rules', async () => {
    const inserted = await propose({
      ...sheet,
      tags: { moments: ['communion', 'entrance'], seasons: ['lent'], themes: ['mass'] },
    });

    expect(inserted?.tags).toEqual({
      moments: ['entrance', 'communion'],
      seasons: ['lent'],
      themes: ['mass'],
      genres: [],
    });
  });

  it('proposes no tags when none are sent or they are the ones the song has', async () => {
    expect((await propose(sheet))?.tags).toBeNull();
    expect(
      (await propose({ ...sheet, tags: { moments: ['entrance'], seasons: [], themes: ['mass'] } }))
        ?.tags,
    ).toBeNull();
  });
});

/** Só o que a busca usa. */
function catalogWith(parts: Partial<SongRepository>) {
  return new Songs({
    songs: parts as SongRepository,
    reports: {} as ReportRepository,
    transactions: new RecordingTransactions(),
    clock: new FixedClock(new Date('2026-12-08T12:00:00Z')),
    ids: new SequentialIds('song'),
  });
}

describe('searching by artist', () => {
  it('passes the artist to the repository, next to the other filters', async () => {
    let asked: PublishedSearch | undefined;
    const catalog = catalogWith({
      searchPublished: async (search) => {
        asked = search;
        return { items: [], total: 0 };
      },
    });

    await catalog.search(viewer, { query: '', artistId: 'artist-1', page: 2, pageSize: 5 });

    expect(asked).toMatchObject({ artistId: 'artist-1', limit: 5, offset: 5 });
  });
});

describe('listing artists', () => {
  const artists: ArtistSummary[] = [
    { id: 'a1', name: 'Grupo Exemplo', songCount: 4 },
    { id: 'a2', name: 'Ágape Fictício', songCount: 1 },
    { id: 'a3', name: 'Coro de Teste', songCount: 2 },
    { id: 'a4', name: 'Grupo Exemplo II', songCount: 3 },
  ];
  const catalog = catalogWith({ publishedArtists: async () => artists });

  it('finds artists by part of the name, ignoring accents and case', async () => {
    expect(await catalog.artists({ query: 'AGAPE', page: 1, pageSize: 20 })).toEqual({
      items: [{ id: 'a2', name: 'Ágape Fictício', songCount: 1 }],
      total: 1,
      page: 1,
      pageSize: 20,
    });
  });

  it('pages the result in order of name', async () => {
    const second = await catalog.artists({ query: '', page: 2, pageSize: 2 });

    expect(second.items.map((artist) => artist.name)).toEqual([
      'Grupo Exemplo',
      'Grupo Exemplo II',
    ]);
    expect(second).toMatchObject({ total: 4, page: 2, pageSize: 2 });
  });

  it('limits the page size and starts at the first page', async () => {
    const found = await catalog.artists({ query: '', page: 0, pageSize: 1000 });

    expect(found.page).toBe(1);
    expect(found.pageSize).toBeLessThanOrEqual(100);
  });
});

describe('reading one artist', () => {
  it('answers with the artist when it has published songs', async () => {
    const artist = { id: 'a1', name: 'Grupo Exemplo', songCount: 4 };
    const catalog = catalogWith({ publishedArtist: async () => artist });

    expect(await catalog.artist('a1')).toEqual(artist);
  });

  it('answers as missing when it has none, without telling it exists', async () => {
    const catalog = catalogWith({ publishedArtist: async () => null });

    await expect(catalog.artist('a1')).rejects.toMatchObject({ kind: 'not-found' });
  });
});

describe('genres of a submission (BR83)', () => {
  it('stores them once each, in the order of the catalog, in a Resenha/Fraternidade song', async () => {
    expect(
      await submit({
        ...submission,
        themes: ['fellowship'],
        genres: ['reggae', 'rock', 'reggae'],
      }),
    ).toMatchObject({ themes: ['fellowship'], genres: ['rock', 'reggae'] });
  });

  it('drops them from any other song', async () => {
    expect(await submit({ ...submission, themes: ['mass'], genres: ['rock'] })).toMatchObject({
      genres: [],
    });
  });
});
