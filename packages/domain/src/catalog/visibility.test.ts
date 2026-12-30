import { describe, expect, it } from 'vitest';
import { canViewSong } from './visibility';
import type { CatalogSong } from './types';

const base: CatalogSong = {
  id: 's1',
  title: 'Exemplo',
  artist: 'Autor fictício',
  artists: [],
  status: 'published',
  submittedBy: 'author',
  links: { youtube: null, spotify: null },
  tags: { moments: [], seasons: [], themes: [], genres: [], celebrations: [] },
};

describe('canViewSong', () => {
  it('shows published songs to any authenticated user', () => {
    expect(canViewSong(base, { userId: 'someone', isModerator: false })).toBe(true);
  });

  it('shows pending songs only to their author and to moderators', () => {
    const pending = { ...base, status: 'pending' as const };

    expect(canViewSong(pending, { userId: 'someone', isModerator: false })).toBe(false);
    expect(canViewSong(pending, { userId: 'author', isModerator: false })).toBe(true);
    expect(canViewSong(pending, { userId: 'mod', isModerator: true })).toBe(true);
  });

  it('hides removed songs from everyone except moderators', () => {
    const removed = { ...base, status: 'removed' as const };

    expect(canViewSong(removed, { userId: 'author', isModerator: false })).toBe(false);
    expect(canViewSong(removed, { userId: 'mod', isModerator: true })).toBe(true);
  });

  it('shows rejected songs only to their author and to moderators', () => {
    const rejected = { ...base, status: 'rejected' as const };

    expect(canViewSong(rejected, { userId: 'someone', isModerator: false })).toBe(false);
    expect(canViewSong(rejected, { userId: 'author', isModerator: false })).toBe(true);
    expect(canViewSong(rejected, { userId: 'mod', isModerator: true })).toBe(true);
  });
});
