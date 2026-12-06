import { ApiError } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import {
  canOpenOffline,
  createInMemoryOfflineStore,
  isUpdateAvailable,
  type OfflineStore,
} from '@missa/sync';
import { copyOf } from '@missa/sync/testing';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useSession } from '../session/session';
import { TEST_NOW } from '../test/wrapper';
import { useDownloads } from './downloads';

const eventId = MOCK_IDS.events.sundayMass;

describe('useDownloads', () => {
  it('downloads, detects a newer revision and removes the copy', async () => {
    const { result } = await renderCoreHook(useDownloads);

    await act(() => result.current.download(eventId));
    await waitFor(() => expect(result.current.stateOf(eventId).status).toBe('ready'));
    expect(canOpenOffline(result.current.stateOf(eventId), new Date(TEST_NOW))).toBe(true);
    expect((await result.current.readLocal(eventId))?.manifest.revision).toBe(1);

    act(() => result.current.notifyRemoteRevision(eventId, 2));
    expect(isUpdateAvailable(result.current.stateOf(eventId))).toBe(true);

    await act(() => result.current.remove(eventId));
    expect(result.current.stateOf(eventId).status).toBe('not_downloaded');
    expect(await result.current.readLocal(eventId)).toBeNull();
  });

  it('clears every local copy', async () => {
    const { result } = await renderCoreHook(useDownloads);
    await act(() => result.current.download(eventId));

    await act(() => result.current.clearAll());

    expect(result.current.states).toEqual({});
    expect(await result.current.readLocal(eventId)).toBeNull();
  });
});

describe('useDownloads with the copies kept on the device (DEM-021)', () => {
  /** O app abre sem alcançar o servidor: o que vale é o que o aparelho guardou. */
  const withoutServer = (mock: MockApiClient) => {
    vi.spyOn(mock.client.offline, 'manifest').mockRejectedValue(new ApiError('network'));
  };

  const keptStore = async (eventId: string) => {
    const store = createInMemoryOfflineStore();
    await store.stage(copyOf(eventId, 1));
    await store.commit(eventId, 1);
    return store;
  };

  it('shows the copies the account already kept when the app opens', async () => {
    const store = await keptStore(eventId);
    const open = vi.fn(() => store);

    const { result } = await renderCoreHook(useDownloads, {
      setup: withoutServer,
      services: { openOfflineStore: open },
    });

    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(open).toHaveBeenCalledWith(MOCK_IDS.users.ana);
    const kept = copyOf(eventId, 1);
    const bytes = new TextEncoder().encode(Object.values(kept.payloads).join('')).length;
    expect(result.current.stateOf(eventId)).toEqual({
      status: 'ready',
      current: {
        revision: 1,
        eventTitle: kept.manifest.eventTitle,
        downloadedAt: kept.downloadedAt,
        validUntil: kept.manifest.validUntil,
        sizeBytes: bytes,
      },
      latestRevision: 1,
    });
  });

  it('does not hide a kept copy because the screen announced the published revision first', async () => {
    const store = await keptStore(eventId);
    const { result } = await renderCoreHook(useDownloads, {
      setup: withoutServer,
      services: { openOfflineStore: () => store },
    });

    act(() => result.current.notifyRemoteRevision(eventId, 1));
    await waitFor(() => expect(result.current.ready).toBe(true));

    expect(result.current.stateOf(eventId).status).toBe('ready');
  });

  it('keeps what each account downloaded apart', async () => {
    const stores = new Map<string, OfflineStore>();
    const open = (accountId: string) => {
      const found = stores.get(accountId) ?? createInMemoryOfflineStore();
      stores.set(accountId, found);
      return found;
    };
    const { result } = await renderCoreHook(
      () => ({ downloads: useDownloads(), session: useSession() }),
      { services: { openOfflineStore: open } },
    );
    await waitFor(() => expect(result.current.downloads.ready).toBe(true));
    await act(() => result.current.downloads.download(eventId));
    await waitFor(() => expect(result.current.downloads.stateOf(eventId).status).toBe('ready'));

    await act(async () => {
      await result.current.session.signUp('Nova Pessoa', 'nova@exemplo.invalid', '12345678');
    });

    await waitFor(() => expect(result.current.session.user?.displayName).toBe('Nova Pessoa'));
    await waitFor(() => expect(result.current.downloads.ready).toBe(true));
    expect(result.current.downloads.states).toEqual({});
    expect(await result.current.downloads.readLocal(eventId)).toBeNull();
    expect(await stores.get(MOCK_IDS.users.ana)?.read(eventId)).not.toBeNull();
  });

  it('opens no store while there is no account', async () => {
    const open = vi.fn(() => createInMemoryOfflineStore());
    const { result } = await renderCoreHook(useDownloads, {
      userId: null,
      services: { openOfflineStore: open },
    });

    await act(() => result.current.download(eventId));

    expect(open).not.toHaveBeenCalled();
    expect(result.current.ready).toBe(false);
    expect(result.current.states).toEqual({});
    expect(await result.current.readLocal(eventId)).toBeNull();
  });

  it('removes the copies of the account from the device on clearAll', async () => {
    const store = await keptStore(eventId);
    const { result } = await renderCoreHook(useDownloads, {
      services: { openOfflineStore: () => store },
    });
    await waitFor(() => expect(result.current.ready).toBe(true));

    await act(() => result.current.clearAll());

    expect(await store.list()).toEqual([]);
    expect(result.current.states).toEqual({});
  });
});
