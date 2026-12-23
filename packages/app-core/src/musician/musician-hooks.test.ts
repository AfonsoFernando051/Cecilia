import { ApiError } from '@missa/api-client';
import {
  createMockApiClient,
  MOCK_IDS,
  mockHash,
  type MockApiClient,
} from '@missa/api-client/mock';
import { createInMemoryOfflineStore, installRevision, type OfflineManifest } from '@missa/sync';
import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useDownloads } from '../downloads/downloads';
import { renderCoreHook } from '../test/render-core-hook';
import { TEST_NOW } from '../test/wrapper';
import { openingItem } from './opening-item';
import { useItemIndex } from './use-item-index';
import { usePlayableSetlist } from './use-playable-setlist';

const { events } = MOCK_IDS;

describe('useItemIndex', () => {
  it('starts at the requested item and stays within the edges', () => {
    const { result } = renderHook(() => useItemIndex(3, 2));
    expect(result.current.index).toBe(1);

    act(() => result.current.next());
    act(() => result.current.next());
    expect(result.current).toMatchObject({ index: 2, isLast: true });

    act(() => result.current.move(-1));
    act(() => result.current.previous());
    act(() => result.current.previous());
    expect(result.current).toMatchObject({ index: 0, isFirst: true });
  });

  it('clamps an out of range starting item', () => {
    expect(renderHook(() => useItemIndex(2, 99)).result.current.index).toBe(1);
    expect(renderHook(() => useItemIndex(0, 1)).result.current.index).toBe(0);
  });
});

describe('openingItem (RF46)', () => {
  const items = [{ itemKey: 'a' }, { itemKey: 'b' }];

  it('opens the chosen song wherever it is in the setlist that was opened', () => {
    expect(openingItem(items, { itemKey: 'b' })).toEqual({ position: 2, missing: false });
  });

  it('says when the chosen song is not there, instead of opening the one in its place', () => {
    expect(openingItem(items, { itemKey: 'x' })).toEqual({ position: 1, missing: true });
  });

  it('keeps the position when no song was chosen', () => {
    expect(openingItem(items, { position: 2 })).toEqual({ position: 2, missing: false });
    expect(openingItem(items, {})).toEqual({ position: 1, missing: false });
  });
});

describe('usePlayableSetlist', () => {
  const useBoth = () => ({
    setlist: usePlayableSetlist(events.sundayMass),
    downloads: useDownloads(),
  });

  it('reads from the server and then prefers the downloaded copy', async () => {
    const { result } = await renderCoreHook(useBoth);
    await waitFor(() =>
      expect(result.current.setlist).toMatchObject({ status: 'ready', source: 'online' }),
    );

    await act(() => result.current.downloads.download(events.sundayMass));

    await waitFor(() =>
      expect(result.current.setlist).toMatchObject({ status: 'ready', source: 'local' }),
    );
  });

  describe('with a copy already kept on the device (DEM-006, BR12)', () => {
    const copyUntil = (validUntil: string) => {
      const manifest: OfflineManifest = {
        eventId: events.sundayMass,
        eventTitle: 'Missa das 10h',
        revision: 1,
        validUntil,
        items: [
          {
            itemKey: 'k1',
            songVersionId: 'v1',
            hash: mockHash('[G]Luz'),
            songTitle: 'Luz',
            originalKey: 'G',
            eventKey: 'G',
            moment: 'entrance',
            momentName: null,
          },
        ],
      };
      const store = createInMemoryOfflineStore();
      return installRevision({
        store,
        manifest,
        payloads: { v1: '[G]Luz' },
        hash: mockHash,
        downloadedAt: TEST_NOW,
      }).then(() => store);
    };
    /** Uma cópia que o servidor reconhece: a que ele próprio entrega, com a validade escolhida. */
    const serverCopyUntil = async (validUntil: string, { without = '' } = {}) => {
      const server = createMockApiClient({ latencyMs: 0, now: () => new Date(TEST_NOW) });
      await server.controls.signInAs(MOCK_IDS.users.ana);
      const { manifest, payloads } = await server.client.offline.manifest(events.sundayMass);
      const store = createInMemoryOfflineStore();
      await installRevision({
        store,
        manifest: {
          ...manifest,
          validUntil,
          items: manifest.items.filter(({ itemKey }) => itemKey !== without),
        },
        payloads,
        hash: mockHash,
        downloadedAt: TEST_NOW,
      });
      return store;
    };
    /** O conteúdo não chega, mas a conta já é conhecida; sem identidade guardada, a conta some. */
    const contentUnreachable = (mock: MockApiClient) => {
      mock.client.offline.manifest = async () => {
        throw new ApiError('network');
      };
    };
    // O relógio do teste marca TEST_NOW.
    const valid = '2026-12-07T12:00:00.000Z';
    const expired = new Date(new Date(TEST_NOW).getTime() - 1).toISOString();

    describe('when the copy does not have the chosen song (RF46)', () => {
      const openAt = (itemKey: string) => () =>
        usePlayableSetlist(events.sundayMass, 'event', itemKey);

      it('reads the server, which has the song the coordination added later', async () => {
        const store = await serverCopyUntil(valid, { without: 'sm-2' });

        const { result } = await renderCoreHook(openAt('sm-2'), {
          services: { openOfflineStore: () => store },
        });

        await waitFor(() =>
          expect(result.current).toMatchObject({
            status: 'ready',
            source: 'online',
            updateAvailable: true,
          }),
        );
      });

      it('plays the copy without network, which is better than nothing', async () => {
        const store = await serverCopyUntil(valid, { without: 'sm-2' });

        const { result } = await renderCoreHook(openAt('sm-2'), {
          services: { openOfflineStore: () => store },
          setup: contentUnreachable,
        });

        await waitFor(() =>
          expect(result.current).toMatchObject({ status: 'ready', source: 'local' }),
        );
      });

      it('keeps the copy when the server does not have the song either', async () => {
        const store = await serverCopyUntil(valid);

        const { result } = await renderCoreHook(openAt('nowhere'), {
          services: { openOfflineStore: () => store },
        });

        await waitFor(() =>
          expect(result.current).toMatchObject({ status: 'ready', source: 'local' }),
        );
      });

      it('prefers the copy that has the song', async () => {
        const store = await serverCopyUntil(valid);

        const { result } = await renderCoreHook(openAt('sm-2'), {
          services: { openOfflineStore: () => store },
        });

        await waitFor(() =>
          expect(result.current).toMatchObject({ status: 'ready', source: 'local' }),
        );
      });
    });

    it('drops a previously loaded server response when reconnection revokes a copy', async () => {
      const store = await serverCopyUntil(valid);
      const listeners = new Set<() => void>();
      const { result, mock } = await renderCoreHook(useBoth, {
        services: {
          openOfflineStore: () => store,
          syncTriggers: (listen) => {
            listeners.add(listen);
            return () => void listeners.delete(listen);
          },
        },
      });
      await waitFor(() => expect(result.current.setlist).toMatchObject({ source: 'local' }));
      mock.client.offline.manifest = async () => {
        throw new ApiError('forbidden');
      };
      act(() => listeners.forEach((listen) => listen()));
      await waitFor(() =>
        expect(result.current.downloads.stateOf(events.sundayMass)).toMatchObject({
          status: 'failed',
          reason: 'access_revoked',
        }),
      );
      await waitFor(() =>
        expect(result.current.setlist).toMatchObject({
          status: 'error',
          error: { kind: 'forbidden' },
        }),
      );
      expect(await store.read(events.sundayMass)).toBeNull();
    });

    it.each(['sync', 'manual'])('blocks an open copy when %s cannot erase it', async (mode) => {
      const store = await serverCopyUntil(valid);
      const listeners = new Set<() => void>();
      const { result, mock } = await renderCoreHook(useBoth, {
        services: {
          openOfflineStore: () => ({
            ...store,
            remove: async () => {
              throw new Error('locked');
            },
          }),
          syncTriggers: (listen) => {
            listeners.add(listen);
            return () => void listeners.delete(listen);
          },
        },
      });
      await waitFor(() => expect(result.current.setlist).toMatchObject({ source: 'local' }));
      mock.client.offline.manifest = async () => {
        throw new ApiError('forbidden');
      };
      if (mode === 'sync') act(() => listeners.forEach((listen) => listen()));
      else await act(() => result.current.downloads.download(events.sundayMass));
      await waitFor(() =>
        expect(result.current.setlist).toMatchObject({
          status: 'error',
          error: { kind: 'forbidden' },
        }),
      );
      expect(result.current.downloads.notices).toEqual([]);
      expect(result.current.downloads.stateOf(events.sundayMass)).toMatchObject({
        status: 'failed',
        current: null,
      });
      contentUnreachable(mock);
      await act(() => result.current.downloads.download(events.sundayMass));
      await waitFor(() =>
        expect(result.current.setlist).toMatchObject({
          status: 'error',
          error: { kind: 'network' },
        }),
      );
    });

    it('blocks a valid copy after a 403 even if local removal fails', async () => {
      const store = await copyUntil(valid);
      const { result } = await renderCoreHook(() => usePlayableSetlist(events.sundayMass), {
        setup: (mock) => {
          mock.client.offline.manifest = async () => {
            throw new ApiError('forbidden');
          };
        },
        services: {
          openOfflineStore: () => ({
            ...store,
            remove: async () => {
              throw new Error('locked');
            },
          }),
        },
      });

      await waitFor(() =>
        expect(result.current).toMatchObject({ status: 'error', error: { kind: 'forbidden' } }),
      );
    });

    it('opens it without network while it is valid', async () => {
      const offlineStore = await copyUntil(valid);
      const { result } = await renderCoreHook(() => usePlayableSetlist(events.sundayMass), {
        setup: contentUnreachable,
        services: { openOfflineStore: () => offlineStore },
      });

      await waitFor(() =>
        expect(result.current).toMatchObject({
          status: 'ready',
          source: 'local',
          copyExpired: false,
        }),
      );
    });

    it('renews the expired copy by itself and then opens it from the device', async () => {
      const offlineStore = await serverCopyUntil(expired);
      const { result } = await renderCoreHook(() => usePlayableSetlist(events.sundayMass), {
        services: { openOfflineStore: () => offlineStore },
      });

      await waitFor(() =>
        expect(result.current).toMatchObject({
          status: 'ready',
          source: 'local',
          copyExpired: false,
        }),
      );
      expect((await offlineStore.read(events.sundayMass))?.manifest.validUntil).toBe(valid);
    });

    it('reads from the server, and says the copy expired, while the renewal does not happen', async () => {
      const offlineStore = await copyUntil(expired);
      const { result } = await renderCoreHook(() => usePlayableSetlist(events.sundayMass), {
        // A primeira leitura funciona; renovar depois falha: a cópia segue vencida.
        setup: (mock) => {
          const read = mock.client.offline.manifest.bind(mock.client.offline);
          let asked = 0;
          mock.client.offline.manifest = (eventId) =>
            (asked += 1) === 1 ? read(eventId) : Promise.reject(new ApiError('server'));
        },
        services: { openOfflineStore: () => offlineStore },
      });

      await waitFor(() =>
        expect(result.current).toMatchObject({
          status: 'ready',
          source: 'online',
          copyExpired: true,
        }),
      );
    });

    it('blocks it without network when it is past its validity', async () => {
      const offlineStore = await copyUntil(expired);
      const { result } = await renderCoreHook(() => usePlayableSetlist(events.sundayMass), {
        setup: contentUnreachable,
        services: { openOfflineStore: () => offlineStore },
      });

      await waitFor(() =>
        expect(result.current).toMatchObject({ status: 'expired', validUntil: expired }),
      );
    });
  });

  it('says when nothing was published', async () => {
    const { result } = await renderCoreHook(() => usePlayableSetlist(events.nextSundayMass));

    await waitFor(() => expect(result.current.status).toBe('not-published'));
  });

  it('fails without network and without a copy', async () => {
    const { result } = await renderCoreHook(() => usePlayableSetlist(events.sundayMass), {
      offline: true,
    });

    await waitFor(() => expect(result.current.status).toBe('error'));
  });
});

describe('usePlayableSetlist of a playlist (BR35, BR36)', () => {
  const usePlaylistAndDownloads = (playlistId: string) => ({
    playlist: usePlayableSetlist(playlistId, 'playlist'),
    downloads: useDownloads(),
  });

  /** Renderiza com uma playlist da Ana; a tela só conhece o id depois de criada. */
  async function withPlaylist(songIds: string[], viewer?: string) {
    let id = 'not-created-yet';
    const rendered = await renderCoreHook(() => usePlaylistAndDownloads(id));
    const created = await rendered.mock.client.playlists.create({ name: 'Ensaio' });
    await rendered.mock.client.playlists.save(created.id, {
      name: 'Ensaio',
      songIds,
      revision: 1,
    });
    if (viewer) await rendered.mock.controls.signInAs(viewer);
    id = created.id;
    rendered.rerender();
    return { ...rendered, id };
  }

  it('reads the playlist from the server, in order, and then prefers the downloaded copy', async () => {
    const { result, id } = await withPlaylist(['song-mercy', 'song-presence']);

    await waitFor(() =>
      expect(result.current.playlist).toMatchObject({ status: 'ready', source: 'online' }),
    );
    const read = result.current.playlist;
    expect(
      read.status === 'ready' && read.revision.manifest.items.map((item) => item.itemKey),
    ).toEqual([`${id}:song-mercy`, `${id}:song-presence`]);

    await act(() => result.current.downloads.download(id, 'playlist'));

    await waitFor(() =>
      expect(result.current.playlist).toMatchObject({ status: 'ready', source: 'local' }),
    );
  });

  it('tells that a playlist of another account was not found', async () => {
    const { result } = await withPlaylist(['song-mercy'], MOCK_IDS.users.bruno);

    await waitFor(() => expect(result.current.playlist).toMatchObject({ status: 'not-published' }));
  });
});
