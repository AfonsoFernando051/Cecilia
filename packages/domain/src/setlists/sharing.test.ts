import { describe, expect, it } from 'vitest';
import type { MinistryEvent } from '../events/types';
import { PLAYLIST_NAME_MAX, PLAYLIST_SONGS_MAX } from '../playlists/playlist-rules';
import {
  canCopySharedSetlist,
  shareRefusal,
  sharedSetlistPlaylist,
  type SharedSetlistSong,
} from './sharing';

const event = (status: MinistryEvent['status']): Pick<MinistryEvent, 'status'> => ({ status });

describe('shareRefusal (BR39)', () => {
  it('shares the published repertoire of a past, ongoing or upcoming event', () => {
    expect(shareRefusal(event('scheduled'), true)).toBeNull();
  });

  it('asks for a published repertoire first', () => {
    expect(shareRefusal(event('scheduled'), false)).toBe('not-published');
  });

  it('does not share a cancelled event', () => {
    expect(shareRefusal(event('cancelled'), true)).toBe('event-cancelled');
  });
});

describe('canCopySharedSetlist', () => {
  it('copies into an event of the same type only, as when reusing a repertoire (RF29)', () => {
    expect(canCopySharedSetlist('mass', 'mass')).toBe(true);
    expect(canCopySharedSetlist('retreat', 'retreat')).toBe(true);
    expect(canCopySharedSetlist('mass', 'retreat')).toBe(false);
    expect(canCopySharedSetlist('rehearsal', 'praise-adoration')).toBe(false);
  });
});

const song = (songId: string): SharedSetlistSong => ({ songId });
const FALLBACK = 'Repertório compartilhado';

describe('sharedSetlistPlaylist', () => {
  it('keeps the songs in the order of the repertoire, once each (BR33)', () => {
    const playlist = sharedSetlistPlaylist(
      'Missa das 10h',
      [song('a'), song('b'), song('a'), song('c')],
      FALLBACK,
    );

    expect(playlist).toEqual({ name: 'Missa das 10h', songIds: ['a', 'b', 'c'] });
  });

  it('fits the name and the number of songs of a playlist', () => {
    const many = Array.from({ length: PLAYLIST_SONGS_MAX + 5 }, (_, index) => song(`s${index}`));

    const playlist = sharedSetlistPlaylist(`  ${'Retiro '.repeat(20)}  `, many, FALLBACK);

    expect(playlist.name.length).toBeLessThanOrEqual(PLAYLIST_NAME_MAX);
    expect(playlist.name).toBe(playlist.name.trim());
    expect(playlist.songIds).toHaveLength(PLAYLIST_SONGS_MAX);
  });

  it('takes the name the screen gives when the event title is blank', () => {
    expect(sharedSetlistPlaylist('   ', [song('a')], FALLBACK).name).toBe(FALLBACK);
  });
});
