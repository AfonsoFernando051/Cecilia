import { describe, expect, it } from 'vitest';
import {
  PLAYLIST_NAME_MAX,
  PLAYLIST_SONGS_MAX,
  PLAYLISTS_PER_ACCOUNT_MAX,
  appendPlaylistSong,
  checkPlaylistSongs,
  movePlaylistSong,
  playlistItemKey,
  playlistName,
  removePlaylistSong,
} from './playlist-rules';

const ids = (count: number) => Array.from({ length: count }, (_, index) => `song-${index}`);

describe('limits (BR33)', () => {
  it('are 80 characters, 200 songs and 50 playlists', () => {
    expect([PLAYLIST_NAME_MAX, PLAYLIST_SONGS_MAX, PLAYLISTS_PER_ACCOUNT_MAX]).toEqual([
      80, 200, 50,
    ]);
  });
});

describe('playlistName', () => {
  it('trims the name', () => {
    expect(playlistName('  Ensaio de sábado  ')).toEqual({ ok: true, value: 'Ensaio de sábado' });
  });

  it('refuses an empty or blank name', () => {
    expect(playlistName('')).toEqual({ ok: false, error: 'empty' });
    expect(playlistName('   ')).toEqual({ ok: false, error: 'empty' });
  });

  it('accepts 80 characters and refuses 81', () => {
    expect(playlistName('a'.repeat(80)).ok).toBe(true);
    expect(playlistName('a'.repeat(81))).toEqual({ ok: false, error: 'too-long' });
  });
});

describe('checkPlaylistSongs', () => {
  it('keeps the order', () => {
    expect(checkPlaylistSongs(['b', 'a', 'c'])).toEqual({ ok: true, value: ['b', 'a', 'c'] });
  });

  it('accepts an empty list', () => {
    expect(checkPlaylistSongs([])).toEqual({ ok: true, value: [] });
  });

  it('refuses a repeated song', () => {
    expect(checkPlaylistSongs(['a', 'b', 'a'])).toEqual({ ok: false, error: 'duplicate' });
  });

  it('accepts 200 songs and refuses 201', () => {
    expect(checkPlaylistSongs(ids(200)).ok).toBe(true);
    expect(checkPlaylistSongs(ids(201))).toEqual({ ok: false, error: 'too-many' });
  });
});

describe('appendPlaylistSong', () => {
  it('puts the song at the end', () => {
    expect(appendPlaylistSong(['a', 'b'], 'c')).toEqual({ ok: true, value: ['a', 'b', 'c'] });
  });

  it('leaves the list as it was when the song is already in it', () => {
    expect(appendPlaylistSong(['a', 'b'], 'a')).toEqual({ ok: true, value: ['a', 'b'] });
  });

  it('refuses a new song when the list is full', () => {
    expect(appendPlaylistSong(ids(200), 'new')).toEqual({ ok: false, error: 'too-many' });
  });

  it('still accepts a song already in a full list', () => {
    expect(appendPlaylistSong(ids(200), 'song-3').ok).toBe(true);
  });
});

describe('playlistItemKey', () => {
  it('is stable for the same song in the same playlist, and differs across playlists', () => {
    expect(playlistItemKey('list-1', 'song-1')).toBe(playlistItemKey('list-1', 'song-1'));
    expect(playlistItemKey('list-1', 'song-1')).not.toBe(playlistItemKey('list-2', 'song-1'));
  });
});

describe('movePlaylistSong', () => {
  it('moves a song one place up or down', () => {
    expect(movePlaylistSong(['a', 'b', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(movePlaylistSong(['a', 'b', 'c'], 'b', 1)).toEqual(['a', 'c', 'b']);
  });

  it('stays put at the edges and for a song that is not there', () => {
    expect(movePlaylistSong(['a', 'b'], 'a', -1)).toEqual(['a', 'b']);
    expect(movePlaylistSong(['a', 'b'], 'b', 1)).toEqual(['a', 'b']);
    expect(movePlaylistSong(['a', 'b'], 'z', 1)).toEqual(['a', 'b']);
  });
});

describe('removePlaylistSong', () => {
  it('takes the song out and keeps the order of the others', () => {
    expect(removePlaylistSong(['a', 'b', 'c'], 'b')).toEqual(['a', 'c']);
  });

  it('leaves the list as it was when the song is not there', () => {
    expect(removePlaylistSong(['a'], 'z')).toEqual(['a']);
  });
});
