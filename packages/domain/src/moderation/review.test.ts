import { describe, expect, it } from 'vitest';
import type { CatalogSong, SongVersion } from '../catalog/types';
import { reviewVersion, takeDownSong, type CatalogEntry } from './review';

const song: CatalogSong = {
  id: 'song-1',
  title: 'Canção de exemplo',
  artist: 'Autor fictício',
  artists: [],
  status: 'published',
  submittedBy: 'author',
  links: { youtube: null, spotify: null },
  tags: { moments: [], seasons: [], themes: [], genres: [], celebrations: [] },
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
const approve = { kind: 'approve' } as const;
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
      );

      expect(result.ok && result.value.song.links).toEqual({ youtube: YOUTUBE, spotify: SPOTIFY });
    });

    it('keeps the current link of a service the proposal left empty', () => {
      const result = reviewVersion(withLinks({ youtube: null, spotify: SPOTIFY }), 'v2', approve);

      expect(result.ok && result.value.song.links).toEqual({
        youtube: 'https://youtu.be/aaaaaaaaaaa',
        spotify: SPOTIFY,
      });
    });

    it('leaves the song links alone when the proposal is rejected', () => {
      const entry = withLinks({ youtube: YOUTUBE, spotify: SPOTIFY });
      const result = reviewVersion(entry, 'v2', reject);

      expect(result.ok && result.value.song.links).toEqual(entry.song.links);
    });

    it('changes nothing for a proposal without links', () => {
      const entry = withLinks(undefined);
      const result = reviewVersion(entry, 'v2', approve);

      expect(result.ok && result.value.song).toEqual(entry.song);
    });
  });

  describe('tags proposed with a new version (BR21)', () => {
    const withTags = (tags: SongVersion['proposedTags']): CatalogEntry => ({
      song: {
        ...song,
        tags: {
          moments: ['entrance'],
          seasons: [],
          themes: ['mass'],
          genres: [],
          celebrations: ['Festa'],
        },
      },
      versions: [version(1, 'published'), { ...version(2, 'pending'), proposedTags: tags }],
    });
    const proposed = { moments: ['communion'], seasons: ['advent'], themes: ['mass'] } as const;

    it('replaces the moments, seasons and categories of the song when approved', () => {
      const result = reviewVersion(withTags(proposed), 'v2', approve);

      expect(result.ok && result.value.song.tags).toEqual({
        ...proposed,
        genres: [],
        celebrations: ['Festa'],
      });
    });

    it('changes the genres it proposes, and keeps them when it is from before the genres (BR83)', () => {
      const { song: tagged, versions } = withTags({
        moments: [],
        seasons: [],
        themes: ['fellowship'],
      });
      const rock = { ...tagged, tags: { ...tagged.tags, genres: ['rock'] as const } };
      const kept = reviewVersion({ song: rock, versions }, 'v2', approve);
      expect(kept.ok && kept.value.song.tags.genres).toEqual(['rock']);

      const changed = reviewVersion(
        withTags({ moments: [], seasons: [], themes: ['fellowship'], genres: ['reggae'] }),
        'v2',
        approve,
      );
      expect(changed.ok && changed.value.song.tags.genres).toEqual(['reggae']);
    });

    it('leaves the song tags alone when the proposal is rejected', () => {
      const entry = withTags(proposed);
      const result = reviewVersion(entry, 'v2', reject);

      expect(result.ok && result.value.song.tags).toEqual(entry.song.tags);
    });

    it('changes nothing for a proposal without tags', () => {
      const entry = withTags(undefined);
      const result = reviewVersion(entry, 'v2', approve);

      expect(result.ok && result.value.song).toEqual(entry.song);
    });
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
    expect(reviewVersion(entry, versionId, approve)).toEqual({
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
  const sent = { ...newSong, song: { ...newSong.song, submittedBy: 'author' } };

  it('may approve it', () => {
    expect(reviewVersion(sent, 'v1', approve).ok).toBe(true);
  });

  it('may turn the submission down', () => {
    expect(reviewVersion(sent, 'v1', reject).ok).toBe(true);
  });
});
