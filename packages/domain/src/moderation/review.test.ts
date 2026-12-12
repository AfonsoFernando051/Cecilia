import { describe, expect, it } from 'vitest';
import type { CatalogSong, SongVersion } from '../catalog/types';
import type { RightsGrant } from './rights';
import { reviewVersion, takeDownSong, type CatalogEntry } from './review';

const song: CatalogSong = {
  id: 'song-1',
  title: 'Canção de exemplo',
  artist: 'Autor fictício',
  artists: [],
  status: 'published',
  submittedBy: 'author',
  links: { youtube: null, spotify: null },
  tags: { moments: [], seasons: [], themes: [], celebrations: [] },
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
const TODAY = '2026-12-06';
const BY = { today: TODAY };
const rights: RightsGrant = {
  grantor: 'Autor fictício, titular da obra',
  evidence: 'Autorização fictícia por escrito',
  attribution: 'Letra e música de Autor fictício.',
  territory: ['BR'],
  expiresOn: null,
  uses: { display: true, transposition: false, offline: true, pdfExport: false },
};
const approve = { kind: 'approve', rights } as const;
const approveWith = (change: Partial<RightsGrant>) =>
  ({ kind: 'approve', rights: { ...rights, ...change } }) as const;
const reject = { kind: 'reject', reason: 'Sem autorização' } as const;

describe('reviewVersion', () => {
  it('publishes a new song and its version when approved', () => {
    const result = reviewVersion(newSong, 'v1', approve, BY);

    expect(result).toMatchObject({
      ok: true,
      value: { song: { status: 'published' }, versions: [{ status: 'published' }] },
    });
  });

  it('publishes a proposal without touching the previous version', () => {
    const result = reviewVersion(proposal, 'v2', approve, BY);

    expect(result.ok && result.value.versions).toEqual([
      proposal.versions[0],
      { ...proposal.versions[1], status: 'published' },
    ]);
  });

  describe('links proposed with a new version (BR19)', () => {
    const YOUTUBE = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
    const SPOTIFY = 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC';
    const withLinks = (links: SongVersion['proposedLinks']): CatalogEntry => ({
      song: { ...song, links: { youtube: 'https://youtu.be/aaaaaaaaaaa', spotify: null } },
      versions: [version(1, 'published'), { ...version(2, 'pending'), proposedLinks: links }],
    });

    it('applies the proposed links to the song only when approved', () => {
      const result = reviewVersion(
        withLinks({ youtube: YOUTUBE, spotify: SPOTIFY }),
        'v2',
        approve,
        BY,
      );

      expect(result.ok && result.value.song.links).toEqual({ youtube: YOUTUBE, spotify: SPOTIFY });
    });

    it('keeps the current link of a service the proposal left empty', () => {
      const result = reviewVersion(
        withLinks({ youtube: null, spotify: SPOTIFY }),
        'v2',
        approve,
        BY,
      );

      expect(result.ok && result.value.song.links).toEqual({
        youtube: 'https://youtu.be/aaaaaaaaaaa',
        spotify: SPOTIFY,
      });
    });

    it('leaves the song links alone when the proposal is rejected', () => {
      const entry = withLinks({ youtube: YOUTUBE, spotify: SPOTIFY });
      const result = reviewVersion(entry, 'v2', reject, BY);

      expect(result.ok && result.value.song.links).toEqual(entry.song.links);
    });

    it('changes nothing for a proposal without links', () => {
      const entry = withLinks(undefined);
      const result = reviewVersion(entry, 'v2', approve, BY);

      expect(result.ok && result.value.song).toEqual(entry.song);
    });
  });

  it('rejects a new song keeping the reason for its author', () => {
    const result = reviewVersion(newSong, 'v1', reject, BY);

    expect(result).toMatchObject({
      ok: true,
      value: {
        song: { status: 'rejected' },
        versions: [{ status: 'rejected', rejectionReason: 'Sem autorização' }],
      },
    });
  });

  it('rejects a proposal while the song stays published', () => {
    const result = reviewVersion(proposal, 'v2', reject, BY);

    expect(result.ok && result.value.song.status).toBe('published');
    expect(result.ok && result.value.versions[1]?.status).toBe('rejected');
  });

  it('requires evidence of authorization to approve (BR05)', () => {
    expect(reviewVersion(newSong, 'v1', approveWith({ evidence: '  ' }), BY)).toEqual({
      ok: false,
      error: 'missing-evidence',
    });
  });

  it('requires confirming that the authorization covers the display of lyrics and chords', () => {
    const decision = approveWith({ uses: { ...rights.uses, display: false } });

    expect(reviewVersion(newSong, 'v1', decision, BY)).toEqual({
      ok: false,
      error: 'missing-coverage',
    });
  });

  it.each([
    ['who authorized', { grantor: '' }, 'missing-grantor'],
    ['the attribution', { attribution: ' ' }, 'missing-attribution'],
    ['a valid territory', { territory: [] }, 'invalid-territory'],
    ['a term that exists', { expiresOn: '2027-02-30' }, 'invalid-expiry'],
    ['a term that has not ended', { expiresOn: '2026-12-05' }, 'expired'],
  ] as const)('requires %s to approve (DEM-004)', (_what, change, error) => {
    expect(reviewVersion(newSong, 'v1', approveWith(change), BY)).toEqual({ ok: false, error });
  });

  it('approves with a term that ends today', () => {
    expect(reviewVersion(newSong, 'v1', approveWith({ expiresOn: TODAY }), BY).ok).toBe(true);
  });

  it('requires a reason to reject', () => {
    expect(reviewVersion(newSong, 'v1', { kind: 'reject', reason: '' }, BY)).toEqual({
      ok: false,
      error: 'missing-reason',
    });
  });

  it.each([
    ['an unknown version', proposal, 'v9'],
    ['a version already published', proposal, 'v1'],
    ['a removed song', { ...proposal, song: { ...song, status: 'removed' } }, 'v2'],
  ] as const)('refuses to review %s', (_case, entry, versionId) => {
    expect(reviewVersion(entry, versionId, approve, BY)).toEqual({
      ok: false,
      error: 'not-pending',
    });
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

describe('a moderator reviewing what they sent', () => {
  const sender = BY;
  const sent = { ...newSong, song: { ...newSong.song, submittedBy: 'author' } };

  it('may approve it, with the authorization recorded like for any other song', () => {
    expect(reviewVersion(sent, 'v1', approve, sender).ok).toBe(true);
    expect(reviewVersion(sent, 'v1', approveWith({ grantor: '' }), sender)).toEqual({
      ok: false,
      error: 'missing-grantor',
    });
  });

  it('may turn the submission down', () => {
    expect(reviewVersion(sent, 'v1', reject, sender).ok).toBe(true);
  });

  it('can still be approved by any other moderator', () => {
    expect(reviewVersion(sent, 'v1', approve, BY).ok).toBe(true);
  });
});
