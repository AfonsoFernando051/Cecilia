import { describe, expect, it } from 'vitest';
import type { CatalogSong, SongVersion, Viewer } from './types';
import { canProposeVersion, canViewVersion, mayProposeVersion, splitVersions } from './versions';

const song: CatalogSong = {
  id: 'song-1',
  title: 'Canção de exemplo',
  artist: 'Autor fictício',
  artists: [],
  status: 'published',
  submittedBy: 'author',
  links: { youtube: null, spotify: null },
  tags: { moments: ['entrance'], seasons: [], themes: [], celebrations: [] },
};

const version = (
  revision: number,
  status: SongVersion['status'],
  kind: SongVersion['kind'] = 'complete',
): SongVersion => ({
  kind,
  id: `song-1-v${revision}`,
  songId: 'song-1',
  revision,
  chordPro: '[G]letra fictícia',
  originalKey: 'G',
  createdAt: '2026-10-01T12:00:00.000Z',
  status,
});

const author: Viewer = { userId: 'author', isModerator: false };
const stranger: Viewer = { userId: 'stranger', isModerator: false };
const moderator: Viewer = { userId: 'moderator', isModerator: true };

describe('canViewVersion', () => {
  it('shows published versions to everyone who can see the song', () => {
    expect(canViewVersion(song, version(1, 'published'), stranger)).toBe(true);
  });

  it('shows a pending version only to its author and to moderators', () => {
    const pending = version(2, 'pending');

    expect(canViewVersion(song, pending, author)).toBe(true);
    expect(canViewVersion(song, pending, moderator)).toBe(true);
    expect(canViewVersion(song, pending, stranger)).toBe(false);
  });

  it('hides every version of a song the viewer cannot see', () => {
    const removed = { ...song, status: 'removed' } as const;

    expect(canViewVersion(removed, version(1, 'published'), stranger)).toBe(false);
  });
});

describe('splitVersions', () => {
  describe('with other kinds of the same song (BR58)', () => {
    const complete = version(1, 'published');
    const simplified = version(2, 'published', 'simplified');

    it('never puts another kind in the place of the complete sheet', () => {
      const split = splitVersions(song, [complete, simplified], stranger);

      expect(split.current).toEqual([complete]);
      expect(split.alternatives).toEqual([simplified]);
    });

    it('keeps the proposal of one kind when another got a newer version', () => {
      const pending = version(3, 'pending', 'riff');
      const split = splitVersions(song, [complete, simplified, pending], author);

      expect(split.proposed).toEqual(pending);
      expect(split.alternatives).toEqual([simplified]);
    });

    it('tells a rejection until the same kind is published, whatever the others got', () => {
      const rejected = version(3, 'rejected', 'riff');
      const newer = version(4, 'published');

      expect(splitVersions(song, [complete, rejected, newer], author).rejected).toEqual(rejected);
      expect(
        splitVersions(song, [complete, rejected, version(5, 'published', 'riff')], author).rejected,
      ).toBeNull();
    });
  });

  const history = [version(1, 'published'), version(2, 'published'), version(3, 'pending')];

  it('keeps the published history and hands the proposal only to who may see it', () => {
    expect(splitVersions(song, history, author)).toEqual({
      current: [history[0], history[1]],
      alternatives: [],
      proposed: history[2],
      rejected: null,
    });
    expect(splitVersions(song, history, stranger)).toEqual({
      current: [history[0], history[1]],
      alternatives: [],
      proposed: null,
      rejected: null,
    });
  });

  it('treats every version of a song still in moderation as current for its author', () => {
    const pendingSong = { ...song, status: 'pending' } as const;
    const first = version(1, 'pending');

    expect(splitVersions(pendingSong, [first], author)).toEqual({
      current: [first],
      alternatives: [],
      proposed: null,
      rejected: null,
    });
    expect(splitVersions(pendingSong, [first], stranger)).toEqual({
      current: [],
      alternatives: [],
      proposed: null,
      rejected: null,
    });
  });
});

describe('canProposeVersion', () => {
  const published = [version(1, 'published')];
  const seeded: CatalogSong = { ...song };
  delete (seeded as { submittedBy?: string }).submittedBy;

  it('allows who submitted the song and the moderation (BR06)', () => {
    expect(canProposeVersion(song, published, author)).toBe(true);
    expect(canProposeVersion(song, published, moderator)).toBe(true);
    expect(canProposeVersion(song, published, stranger)).toBe(false);
  });

  it('refuses while another proposal waits for moderation', () => {
    const waiting = [...published, version(2, 'pending')];

    expect(canProposeVersion(song, waiting, author)).toBe(false);
    expect(canProposeVersion(song, waiting, moderator)).toBe(false);
  });

  it('refuses unless the song is published', () => {
    for (const status of ['pending', 'removed'] as const) {
      expect(canProposeVersion({ ...song, status }, published, author)).toBe(false);
      expect(canProposeVersion({ ...song, status }, published, moderator)).toBe(false);
    }
  });

  it('leaves songs without a recorded author to the moderation', () => {
    expect(canProposeVersion(seeded, published, moderator)).toBe(true);
    expect(canProposeVersion(seeded, published, author)).toBe(false);
    expect(canProposeVersion(seeded, published, stranger)).toBe(false);
  });
});

describe('mayProposeVersion', () => {
  it('is who submitted the song or the moderation, whatever the song status', () => {
    const waiting = { ...song, status: 'pending' as const };

    expect(mayProposeVersion(waiting, author)).toBe(true);
    expect(mayProposeVersion(waiting, moderator)).toBe(true);
    expect(mayProposeVersion(waiting, stranger)).toBe(false);
  });
});

describe('rejected content (RF08)', () => {
  const rejected = { ...version(2, 'rejected'), rejectionReason: 'Sem autorização' };

  it('hands the author the rejection that is newer than the version in use', () => {
    const history = [version(1, 'published'), rejected];

    expect(splitVersions(song, history, author).rejected).toEqual(rejected);
    expect(splitVersions(song, history, stranger).rejected).toBeNull();
    expect(splitVersions(song, history, author).current).toEqual([history[0]]);
  });

  it('forgets a rejection once a later version is published', () => {
    const history = [version(1, 'published'), rejected, version(3, 'published')];

    expect(splitVersions(song, history, author).rejected).toBeNull();
  });

  it('keeps a rejected new song readable only by its author and moderators', () => {
    const rejectedSong = { ...song, status: 'rejected' } as const;
    const first = version(1, 'rejected');

    expect(splitVersions(rejectedSong, [first], author).current).toEqual([first]);
    expect(splitVersions(rejectedSong, [first], author).rejected).toEqual(first);
    expect(splitVersions(rejectedSong, [first], stranger).current).toEqual([]);
  });
});
