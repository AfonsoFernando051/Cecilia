import { describe, expect, it } from 'vitest';
import type { CatalogSong, SongVersion } from '../catalog/types';
import { reviewVersion, takeDownSong, type CatalogEntry } from './review';

const song: CatalogSong = {
  id: 'song-1',
  title: 'Canção de exemplo',
  artist: 'Autor fictício',
  status: 'published',
  submittedBy: 'author',
  tags: { moments: [], seasons: [], celebrations: [] },
};

const version = (revision: number, status: SongVersion['status']): SongVersion => ({
  id: `v${revision}`,
  songId: 'song-1',
  revision,
  chordPro: '[G]letra fictícia',
  originalKey: 'G',
  createdAt: '2026-10-01T12:00:00.000Z',
  status,
});

const newSong: CatalogEntry = {
  song: { ...song, status: 'pending' },
  versions: [version(1, 'pending')],
};
const proposal: CatalogEntry = {
  song,
  versions: [version(1, 'published'), version(2, 'pending')],
};
const approve = {
  kind: 'approve',
  evidence: 'Autorização fictícia por escrito',
  coversUse: true,
} as const;
const reject = { kind: 'reject', reason: 'Sem autorização' } as const;

describe('reviewVersion', () => {
  it('publishes a new song and its version when approved', () => {
    const result = reviewVersion(newSong, 'v1', approve);

    expect(result).toMatchObject({
      ok: true,
      value: { song: { status: 'published' }, versions: [{ status: 'published' }] },
    });
  });

  it('publishes a proposal without touching the previous version', () => {
    const result = reviewVersion(proposal, 'v2', approve);

    expect(result.ok && result.value.versions).toEqual([
      proposal.versions[0],
      { ...proposal.versions[1], status: 'published' },
    ]);
  });

  it('rejects a new song keeping the reason for its author', () => {
    const result = reviewVersion(newSong, 'v1', reject);

    expect(result).toMatchObject({
      ok: true,
      value: {
        song: { status: 'rejected' },
        versions: [{ status: 'rejected', rejectionReason: 'Sem autorização' }],
      },
    });
  });

  it('rejects a proposal while the song stays published', () => {
    const result = reviewVersion(proposal, 'v2', reject);

    expect(result.ok && result.value.song.status).toBe('published');
    expect(result.ok && result.value.versions[1]?.status).toBe('rejected');
  });

  it('requires evidence of authorization to approve (BR05)', () => {
    expect(reviewVersion(newSong, 'v1', { ...approve, evidence: '  ' })).toEqual({
      ok: false,
      error: 'missing-evidence',
    });
  });

  it('requires confirming that the authorization covers display, distribution and offline use', () => {
    expect(reviewVersion(newSong, 'v1', { ...approve, coversUse: false })).toEqual({
      ok: false,
      error: 'missing-coverage',
    });
  });

  it('requires a reason to reject', () => {
    expect(reviewVersion(newSong, 'v1', { kind: 'reject', reason: '' })).toEqual({
      ok: false,
      error: 'missing-reason',
    });
  });

  it.each([
    ['an unknown version', proposal, 'v9'],
    ['a version already published', proposal, 'v1'],
    ['a removed song', { ...proposal, song: { ...song, status: 'removed' } }, 'v2'],
  ] as const)('refuses to review %s', (_case, entry, versionId) => {
    expect(reviewVersion(entry, versionId, approve)).toEqual({ ok: false, error: 'not-pending' });
  });
});

describe('takeDownSong', () => {
  it('removes a published song from the catalog (RF09)', () => {
    const result = takeDownSong(proposal);

    expect(result.ok && result.value.song.status).toBe('removed');
  });

  it('refuses songs that are not published', () => {
    expect(takeDownSong(newSong)).toEqual({ ok: false, error: 'not-published' });
  });
});
