import type { ArtistSummary, CatalogSong } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { FixedClock, RecordingTransactions, SequentialIds } from '../../kernel/application/fakes';
import type { NewSong, PublishedSearch, ReportRepository, SongRepository } from './ports';
import { Songs, type SubmissionInput } from './songs';

const viewer = { userId: 'author', isModerator: false };
const submission: SubmissionInput = {
  title: 'Canção fictícia',
  artist: 'Autor fictício',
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
  it('keeps the liturgical seasons it is marked for', async () => {
    expect((await submit({ ...submission, seasons: ['advent'] }))?.seasons).toEqual(['advent']);
  });

  it('marks no season when none is sent, which means any of them', async () => {
    expect((await submit(submission))?.seasons).toEqual([]);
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

    await catalog.search(viewer, { query: '', artist: 'Grupo Exemplo', page: 2, pageSize: 5 });

    expect(asked).toMatchObject({ artist: 'Grupo Exemplo', limit: 5, offset: 5 });
  });
});

describe('listing artists', () => {
  const artists: ArtistSummary[] = [
    { name: 'Grupo Exemplo', songCount: 4 },
    { name: 'Ágape Fictício', songCount: 1 },
    { name: 'Coro de Teste', songCount: 2 },
    { name: 'Grupo Exemplo II', songCount: 3 },
  ];
  const catalog = catalogWith({ publishedArtists: async () => artists });

  it('finds artists by part of the name, ignoring accents and case', async () => {
    expect(await catalog.artists({ query: 'AGAPE', page: 1, pageSize: 20 })).toEqual({
      items: [{ name: 'Ágape Fictício', songCount: 1 }],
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
