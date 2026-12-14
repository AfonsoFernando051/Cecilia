import {
  ApiError,
  type OfflineApi,
  type OfflineManifestDto,
  type OfflinePackageDto,
  type PlaylistsApi,
} from '@missa/api-client';
import { mockHash } from '@missa/api-client/mock';
import {
  createInMemoryOfflineStore,
  downloadReducer,
  initialDownloadState,
  type DownloadEvent,
  type OfflineStore,
} from '@missa/sync';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CopyNotice } from './copy-notice';
import { runDownload } from './run-download';
import { syncCopies } from './sync-copies';

const NOW = new Date('2026-12-14T12:00:00.000Z');
const WEEK = '2026-12-21T12:00:00.000Z';

const chordsOf = (n: number, edition = 1) => `[G]Texto fictício ${n} (${edition})`;

function playlistPackage(revision: number, songs: readonly [number, number][]): OfflinePackageDto {
  const manifest: OfflineManifestDto = {
    kind: 'playlist',
    eventId: 'playlist-1',
    eventTitle: 'Ensaio de sábado',
    revision,
    validUntil: WEEK,
    items: songs.map(([n, edition]) => ({
      itemKey: `playlist-1:song-${n}`,
      songVersionId: `version-${n}-${edition}`,
      hash: mockHash(chordsOf(n, edition)),
      songTitle: `Canto ${n} (fictício)`,
      originalKey: 'G',
      eventKey: 'G',
      moment: null,
      momentName: null,
      links: { youtube: null, spotify: null },
    })),
  };
  return {
    manifest,
    payloads: Object.fromEntries(
      songs.map(([n, edition]) => [`version-${n}-${edition}`, chordsOf(n, edition)]),
    ),
  };
}

class FakeApi {
  readonly packages = new Map<string, OfflinePackageDto | ApiError>();
  /** O que `list` responde: os IDs das playlists da conta, ou o erro. */
  mine: readonly string[] | ApiError = ['playlist-1'];
  readonly asked: string[] = [];

  readonly offline: OfflineApi = {
    manifest: (eventId) => {
      this.asked.push(`event ${eventId}`);
      return Promise.reject(new ApiError('network'));
    },
  };

  readonly playlists: Pick<PlaylistsApi, 'offlinePackage' | 'list'> = {
    offlinePackage: (playlistId) => {
      this.asked.push(`playlist ${playlistId}`);
      const answer = this.packages.get(playlistId);
      if (answer instanceof ApiError) return Promise.reject(answer);
      return answer ? Promise.resolve(answer) : Promise.reject(new ApiError('network'));
    },
    list: () =>
      this.mine instanceof ApiError
        ? Promise.reject(this.mine)
        : Promise.resolve(
            this.mine.map((id) => ({ id, name: 'x', revision: 1, songCount: 1, updatedAt: '' })),
          ),
  };
}

async function keep(store: OfflineStore, pack: OfflinePackageDto) {
  await store.stage({ ...pack, downloadedAt: '2026-12-10T12:00:00.000Z' });
  await store.commit(pack.manifest.eventId, pack.manifest.revision);
}

describe('playlist copies on the device (BR36)', () => {
  let api: FakeApi;
  let store: OfflineStore;
  let events: DownloadEvent[];
  let notices: CopyNotice[];

  beforeEach(() => {
    api = new FakeApi();
    store = createInMemoryOfflineStore();
    events = [];
    notices = [];
  });

  const sync = () =>
    syncCopies({
      offline: api.offline,
      playlists: api.playlists,
      store,
      hash: mockHash,
      now: () => NOW,
      dispatchFor: () => (event) => events.push(event),
      onRemoved: (notice) => notices.push(notice),
      skip: () => false,
      exclusive: (work) => work(),
    });

  const state = () => events.reduce(downloadReducer, initialDownloadState);

  describe('download', () => {
    const download = () =>
      runDownload({
        api: { offline: api.offline, playlists: api.playlists },
        kind: 'playlist',
        store,
        eventId: 'playlist-1',
        dispatch: (event) => events.push(event),
        write: (work) => work(),
        now: () => NOW,
        hash: mockHash,
        progressDelayMs: 0,
      });

    it('asks the playlist route, and keeps the copy as a playlist', async () => {
      api.packages.set(
        'playlist-1',
        playlistPackage(3, [
          [1, 1],
          [2, 1],
        ]),
      );

      await download();

      expect(api.asked).toEqual(['playlist playlist-1']);
      expect(state()).toMatchObject({
        status: 'ready',
        current: { revision: 3, eventTitle: 'Ensaio de sábado', kind: 'playlist' },
      });
      expect((await store.read('playlist-1'))?.manifest.kind).toBe('playlist');
    });

    it('drops the copy when the playlist was deleted, and says so', async () => {
      await keep(store, playlistPackage(3, [[1, 1]]));
      api.packages.set('playlist-1', new ApiError('not_found'));
      api.mine = [];

      await download();

      expect(state()).toMatchObject({ status: 'failed', reason: 'access_revoked', current: null });
      expect(await store.read('playlist-1')).toBeNull();
    });

    it('keeps the copy when the 404 is not proof, because the list is out of reach', async () => {
      await keep(store, playlistPackage(3, [[1, 1]]));
      api.packages.set('playlist-1', new ApiError('not_found'));
      api.mine = new ApiError('network');

      await download();

      expect(state()).toMatchObject({ status: 'failed', reason: 'network' });
      expect(await store.read('playlist-1')).not.toBeNull();
    });
  });

  describe('conference on opening and on reconnecting', () => {
    it('asks the playlist route for a playlist copy, never the event route', async () => {
      await keep(store, playlistPackage(3, [[1, 1]]));
      api.packages.set('playlist-1', playlistPackage(3, [[1, 1]]));

      await sync();

      expect(api.asked).toEqual(['playlist playlist-1']);
    });

    it('swaps the whole copy when a song got a new version though the revision is the same', async () => {
      await keep(
        store,
        playlistPackage(3, [
          [1, 1],
          [2, 1],
        ]),
      );
      api.packages.set(
        'playlist-1',
        playlistPackage(3, [
          [1, 1],
          [2, 2],
        ]),
      );

      await sync();

      const kept = await store.read('playlist-1');
      expect(kept?.manifest.items.map((item) => item.songVersionId)).toEqual([
        'version-1-1',
        'version-2-2',
      ]);
      expect(Object.keys(kept?.payloads ?? {}).sort()).toEqual(['version-1-1', 'version-2-2']);
      expect(state()).toMatchObject({ status: 'ready' });
    });

    it('swaps the copy when the playlist changed, taking out the song that left', async () => {
      await keep(
        store,
        playlistPackage(3, [
          [1, 1],
          [2, 1],
        ]),
      );
      api.packages.set('playlist-1', playlistPackage(4, [[2, 1]]));

      await sync();

      const kept = await store.read('playlist-1');
      expect(kept?.manifest.revision).toBe(4);
      expect(Object.keys(kept?.payloads ?? {})).toEqual(['version-2-1']);
    });

    it('erases the copy of a deleted playlist, and notes it for the screen', async () => {
      await keep(store, playlistPackage(3, [[1, 1]]));
      api.packages.set('playlist-1', new ApiError('not_found'));
      api.mine = ['another-playlist'];

      await sync();

      expect(await store.read('playlist-1')).toBeNull();
      expect(notices).toEqual([
        {
          eventId: 'playlist-1',
          eventTitle: 'Ensaio de sábado',
          reason: 'access_revoked',
          kind: 'playlist',
        },
      ]);
    });

    it('keeps the copy when the server answers 404 but still lists the playlist', async () => {
      await keep(store, playlistPackage(3, [[1, 1]]));
      api.packages.set('playlist-1', new ApiError('not_found'));
      api.mine = ['playlist-1'];

      await sync();

      expect(await store.read('playlist-1')).not.toBeNull();
      expect(notices).toEqual([]);
    });

    it('keeps the copy when the 404 comes with a list that cannot be read', async () => {
      await keep(store, playlistPackage(3, [[1, 1]]));
      api.packages.set('playlist-1', new ApiError('not_found'));
      api.mine = new ApiError('server');

      await sync();

      expect(await store.read('playlist-1')).not.toBeNull();
    });

    it('keeps the copy with no network or with a server error', async () => {
      await keep(store, playlistPackage(3, [[1, 1]]));
      api.packages.set('playlist-1', new ApiError('server'));

      await sync();

      expect(await store.read('playlist-1')).not.toBeNull();
      expect(notices).toEqual([]);
    });
  });
});
