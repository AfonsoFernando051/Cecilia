import type { CatalogSong } from '@missa/domain';
import { describe, expect, it } from 'vitest';
import { FixedClock, RecordingTransactions, SequentialIds } from '../../kernel/application/fakes';
import type { NewSong, ReportRepository, SongRepository } from './ports';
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
