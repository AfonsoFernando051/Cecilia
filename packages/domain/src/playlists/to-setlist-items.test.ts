import { describe, expect, it } from 'vitest';
import { playlistToSetlistItems } from './to-setlist-items';
import type { PlaylistSong } from './types';

const song = (id: string, key: string): PlaylistSong => ({
  songId: `song-${id}`,
  songVersionId: `version-${id}`,
  title: `Música ${id}`,
  artist: 'Artista',
  originalKey: key,
});

describe('playlistToSetlistItems (BR32)', () => {
  it('copies the songs in the playlist order, each in its original key and without a moment', () => {
    let next = 0;
    const items = playlistToSetlistItems([song('a', 'G'), song('b', 'Dm')], () => `key-${++next}`);

    expect(items).toEqual([
      {
        itemKey: 'key-1',
        songId: 'song-a',
        songVersionId: 'version-a',
        moment: null,
        momentName: null,
        eventKey: 'G',
      },
      {
        itemKey: 'key-2',
        songId: 'song-b',
        songVersionId: 'version-b',
        moment: null,
        momentName: null,
        eventKey: 'Dm',
      },
    ]);
  });

  it('gives an empty list for an empty playlist', () => {
    expect(playlistToSetlistItems([], () => 'unused')).toEqual([]);
  });
});
