import { offlineValidUntil, type Playlist, type PlaylistSong } from '@missa/domain';
import { beforeEach, describe, expect, it } from 'vitest';
import { ApplicationError } from '../../kernel/application/errors';
import { FixedClock, refusalOf } from '../../kernel/application/fakes';
import { PlaylistOfflinePackages } from './playlist-offline-packages';
import type { CatalogContents, ContentDigest, DeliverableContent, OwnPlaylists } from './ports';

const NOW = new Date('2026-12-14T12:00:00.000Z');

const song = (n: number): PlaylistSong => ({
  songId: `song-${n}`,
  songVersionId: `version-${n}`,
  title: `Canto ${n} (fictício)`,
  artist: 'Artista',
  originalKey: n === 2 ? 'Dm' : 'G',
});

const playlist: Playlist = {
  id: 'playlist-1',
  name: 'Ensaio de sábado',
  revision: 4,
  songs: [song(1), song(2)],
};

const content = (n: number) =>
  [
    `version-${n}`,
    {
      links: { youtube: `https://youtu.be/${n}`, spotify: null },
      songTitle: `Canto ${n} (fictício)`,
      originalKey: n === 2 ? 'Dm' : 'G',
      chordPro: `[G]Texto fictício ${n}`,
    },
  ] as const;

class FakePlaylists implements OwnPlaylists {
  found: Playlist | null = playlist;

  get(userId: string) {
    if (userId !== 'ana' || !this.found) throw new ApplicationError('not-found');
    return Promise.resolve(this.found);
  }
}

class FakeCatalog implements CatalogContents {
  deliverable = new Map<string, DeliverableContent>([content(1), content(2)]);

  contents(versionIds: readonly string[]) {
    return Promise.resolve(
      new Map([...this.deliverable].filter(([versionId]) => versionIds.includes(versionId))),
    );
  }
}

const digest: ContentDigest = { sha256Hex: (text) => `sha256(${text})` };

describe('PlaylistOfflinePackages (BR36)', () => {
  let playlists: FakePlaylists;
  let catalog: FakeCatalog;
  let useCase: PlaylistOfflinePackages;

  beforeEach(() => {
    playlists = new FakePlaylists();
    catalog = new FakeCatalog();
    useCase = new PlaylistOfflinePackages({
      playlists,
      catalog,
      songNotes: { listOf: async () => [{ songId: 'song-2', text: 'nota longa' }] },
      digest,
      clock: new FixedClock(NOW),
    });
  });

  it('describes the copy as a playlist, with the id and the name where an event has its own', async () => {
    const { manifest } = await useCase.of('ana', 'playlist-1');

    expect(manifest).toMatchObject({
      kind: 'playlist',
      eventId: 'playlist-1',
      eventTitle: 'Ensaio de sábado',
      revision: 4,
      validUntil: offlineValidUntil(NOW).toISOString(),
    });
  });

  it('lists each song in order, in its original key, with a stable item key and no moment', async () => {
    const { manifest } = await useCase.of('ana', 'playlist-1');

    expect(manifest.items).toEqual([
      {
        itemKey: 'playlist-1:song-1',
        songId: 'song-1',
        songVersionId: 'version-1',
        hash: 'sha256([G]Texto fictício 1)',
        songTitle: 'Canto 1 (fictício)',
        originalKey: 'G',
        eventKey: 'G',
        moment: null,
        momentName: null,
        links: { youtube: 'https://youtu.be/1', spotify: null },
      },
      expect.objectContaining({
        itemKey: 'playlist-1:song-2',
        originalKey: 'Dm',
        eventKey: 'Dm',
        personalNote: 'nota longa',
      }),
    ]);
  });

  it('delivers the chords of each version, to be checked against the hash', async () => {
    const { payloads } = await useCase.of('ana', 'playlist-1');

    expect(payloads).toEqual({
      'version-1': '[G]Texto fictício 1',
      'version-2': '[G]Texto fictício 2',
    });
  });

  it('leaves out a song whose content can no longer be delivered (BR12)', async () => {
    catalog.deliverable.delete('version-2');

    const { manifest, payloads } = await useCase.of('ana', 'playlist-1');

    expect(manifest.items.map((item) => item.songVersionId)).toEqual(['version-1']);
    expect(Object.keys(payloads)).toEqual(['version-1']);
  });

  it('gives an empty copy for an empty playlist', async () => {
    playlists.found = { ...playlist, songs: [] };

    expect((await useCase.of('ana', 'playlist-1')).manifest.items).toEqual([]);
  });

  it('answers not found when the playlist is not the account’s', async () => {
    expect(await refusalOf(useCase.of('bia', 'playlist-1'))).toEqual({
      kind: 'not-found',
      code: undefined,
    });
  });
});
