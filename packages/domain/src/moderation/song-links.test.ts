import { describe, expect, it } from 'vitest';
import type { CatalogSong } from '../catalog/types';
import { changeSongLinks } from './song-links';

const YOUTUBE = 'https://youtu.be/abcDEF12_-3';
const SPOTIFY = 'https://open.spotify.com/track/0123456789abcdefABCDEF';
const song: CatalogSong = {
  id: 's1',
  title: 'Cifra fictícia',
  artist: 'Autor fictício',
  artists: [],
  status: 'published',
  links: { youtube: YOUTUBE, spotify: null },
  tags: { moments: [], seasons: [], themes: [], genres: [], celebrations: [] },
};

describe('changeSongLinks', () => {
  it('returns the new links with what to record about them', () => {
    expect(changeSongLinks(song, { youtube: null, spotify: SPOTIFY })).toEqual({
      ok: true,
      value: {
        links: { youtube: null, spotify: SPOTIFY },
        note: `YouTube: sem link · Spotify: ${SPOTIFY}`,
      },
    });
  });

  it('returns nothing to save when the links are the same', () => {
    expect(changeSongLinks(song, { youtube: ` ${YOUTUBE}`, spotify: '' })).toEqual({
      ok: true,
      value: null,
    });
  });

  it('keeps the record within the size of a moderation note', () => {
    const long = (base: string) => `${base}?si=${'a'.repeat(500 - base.length - 4)}`;
    const result = changeSongLinks(song, { youtube: long(YOUTUBE), spotify: long(SPOTIFY) });

    expect(result.ok && result.value?.note.length).toBe(1000);
  });

  it('refuses an unaccepted link and a song that was taken down', () => {
    expect(changeSongLinks(song, { youtube: SPOTIFY })).toEqual({
      ok: false,
      error: 'invalid-youtube-link',
    });
    expect(changeSongLinks({ ...song, status: 'removed' }, { youtube: YOUTUBE })).toEqual({
      ok: false,
      error: 'song-removed',
    });
  });
});
