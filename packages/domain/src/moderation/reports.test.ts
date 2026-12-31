import { describe, expect, it } from 'vitest';
import type { CatalogSong } from '../catalog/types';
import { fileReport, type SongReport } from './reports';

const song: CatalogSong = {
  id: 'song-1',
  title: 'Canção de exemplo',
  artist: 'Autor fictício',
  artists: [],
  status: 'published',
  links: { youtube: null, spotify: null },
  tags: { moments: [], seasons: [], themes: [], genres: [], celebrations: [] },
};
const input = {
  id: 'report-1',
  song,
  reports: [] as readonly SongReport[],
  reporterId: 'user-1',
  reason: '  Conteúdo sem autorização ',
  createdAt: '2026-12-01T12:00:00.000Z',
};

describe('fileReport', () => {
  it('opens a report with the trimmed reason', () => {
    expect(fileReport(input)).toEqual({
      ok: true,
      value: {
        id: 'report-1',
        songId: 'song-1',
        reporterId: 'user-1',
        reason: 'Conteúdo sem autorização',
        createdAt: '2026-12-01T12:00:00.000Z',
        status: 'open',
      },
    });
  });

  it('requires a reason', () => {
    expect(fileReport({ ...input, reason: ' ' })).toEqual({ ok: false, error: 'missing-reason' });
  });

  it('only accepts reports of published songs', () => {
    expect(fileReport({ ...input, song: { ...song, status: 'pending' } })).toEqual({
      ok: false,
      error: 'not-published',
    });
  });

  it('keeps one open report per person and song', () => {
    const first = fileReport(input);
    const reports = first.ok ? [first.value] : [];

    expect(fileReport({ ...input, id: 'report-2', reports })).toEqual({
      ok: false,
      error: 'already-reported',
    });
    expect(fileReport({ ...input, reports, reporterId: 'user-2' }).ok).toBe(true);
    expect(
      fileReport({ ...input, reports: reports.map((r) => ({ ...r, status: 'dismissed' })) }).ok,
    ).toBe(true);
  });
});
