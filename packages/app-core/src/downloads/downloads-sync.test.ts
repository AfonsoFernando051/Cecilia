import { ApiError } from '@missa/api-client';
import {
  createMockApiClient,
  MOCK_IDS,
  mockHash,
  type MockApiClient,
} from '@missa/api-client/mock';
import {
  createInMemoryOfflineStore,
  hasExpired,
  installRevision,
  type OfflineStore,
} from '@missa/sync';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSession } from '../session/session';
import { renderCoreHook } from '../test/render-core-hook';
import { TEST_NOW } from '../test/wrapper';
import { useDownloads } from './downloads';

const eventId = MOCK_IDS.events.sundayMass;
const WEEK_FROM_NOW = '2026-12-07T12:00:00.000Z';
const EXPIRED = '2026-11-29T12:00:00.000Z';

/** Guarda no aparelho a cópia que o servidor simulado entrega, com a validade que o teste quiser. */
async function keepServerCopy(store: OfflineStore, patch: { validUntil: string }) {
  const server: MockApiClient = createMockApiClient({
    latencyMs: 0,
    now: () => new Date(TEST_NOW),
  });
  await server.controls.signInAs(MOCK_IDS.users.ana);
  const { manifest, payloads } = await server.client.offline.manifest(eventId);
  await installRevision({
    store,
    manifest: { ...manifest, ...patch },
    payloads,
    hash: mockHash,
    downloadedAt: '2026-11-28T12:00:00.000Z',
  });
}

/** Um aparelho com a cópia guardada, antes de o app abrir. */
async function deviceWithCopy(patch = { validUntil: '2026-11-30T13:00:00.000Z' }) {
  const store = createInMemoryOfflineStore();
  await keepServerCopy(store, patch);
  return store;
}

const renderOpening = async (
  store: OfflineStore,
  options: {
    setup?: (mock: MockApiClient) => void;
    syncTriggers?: (listener: () => void) => () => void;
  } = {},
) =>
  renderCoreHook(() => ({ downloads: useDownloads(), session: useSession() }), {
    setup: options.setup,
    services: {
      // Cada conta tem o seu armazenamento; só a Ana tem cópias.
      openOfflineStore: (accountId) =>
        accountId === MOCK_IDS.users.ana ? store : createInMemoryOfflineStore(),
      syncTriggers: options.syncTriggers,
    },
  });

const refuseWith = (kind: ConstructorParameters<typeof ApiError>[0]) => (mock: MockApiClient) => {
  vi.spyOn(mock.client.offline, 'manifest').mockRejectedValue(new ApiError(kind));
};

describe('syncing the copies when the app opens (RF22, BR12)', () => {
  it('renews the validity of a copy that was about to expire', async () => {
    const store = await deviceWithCopy();

    const { result } = await renderOpening(store);

    await waitFor(() =>
      expect(result.current.downloads.stateOf(eventId)).toMatchObject({
        status: 'ready',
        current: { validUntil: WEEK_FROM_NOW },
      }),
    );
    expect((await store.read(eventId))?.manifest.validUntil).toBe(WEEK_FROM_NOW);
  });

  it('renews a copy that had already expired, as soon as there is a connection', async () => {
    const store = await deviceWithCopy({ validUntil: EXPIRED });

    const { result } = await renderOpening(store);

    await waitFor(() =>
      expect(result.current.downloads.stateOf(eventId)).toMatchObject({
        status: 'ready',
        current: { validUntil: WEEK_FROM_NOW },
      }),
    );
    expect(hasExpired(result.current.downloads.stateOf(eventId), new Date(TEST_NOW))).toBe(false);
    expect((await store.read(eventId))?.manifest.validUntil).toBe(WEEK_FROM_NOW);
  });

  it('erases the copy and tells the person when the access was revoked', async () => {
    const store = await deviceWithCopy();

    const { result } = await renderOpening(store, { setup: refuseWith('forbidden') });

    await waitFor(() => expect(result.current.downloads.notices).toHaveLength(1));
    expect(result.current.downloads.notices[0]).toMatchObject({
      eventId,
      eventTitle: 'Missa das 10h',
      reason: 'access_revoked',
    });
    expect(result.current.downloads.stateOf(eventId)).toEqual({
      status: 'failed',
      reason: 'access_revoked',
      current: null,
    });
    expect(await store.read(eventId)).toBeNull();
    expect(await result.current.downloads.readLocal(eventId)).toBeNull();
  });

  it('lets the person dismiss the notice', async () => {
    const store = await deviceWithCopy();
    const { result } = await renderOpening(store, { setup: refuseWith('forbidden') });
    await waitFor(() => expect(result.current.downloads.notices).toHaveLength(1));

    act(() => result.current.downloads.dismissNotice(eventId));

    expect(result.current.downloads.notices).toEqual([]);
  });

  it.each(['network', 'server', 'unauthorized'] as const)(
    'keeps the copy and stays quiet when the check fails with %s',
    async (kind) => {
      const store = await deviceWithCopy();
      let asked: ReturnType<typeof vi.spyOn> | undefined;

      const { result } = await renderOpening(store, {
        setup: (mock) => {
          asked = vi.spyOn(mock.client.offline, 'manifest').mockRejectedValue(new ApiError(kind));
        },
      });

      await waitFor(() => expect(asked).toHaveBeenCalled());
      await act(async () => {});
      expect(result.current.downloads.notices).toEqual([]);
      expect(result.current.downloads.stateOf(eventId)).toMatchObject({
        status: 'ready',
        current: { validUntil: '2026-11-30T13:00:00.000Z' },
      });
      expect((await store.read(eventId))?.manifest.validUntil).toBe('2026-11-30T13:00:00.000Z');
    },
  );

  it('does not ask the server when there is no account', async () => {
    const asked = vi.fn();

    await renderCoreHook(useDownloads, {
      userId: null,
      setup: (mock) => {
        vi.spyOn(mock.client.offline, 'manifest').mockImplementation(asked);
      },
      services: { openOfflineStore: () => createInMemoryOfflineStore() },
    });
    await act(async () => {});

    expect(asked).not.toHaveBeenCalled();
  });
});

describe('syncing while the account leaves (RF23)', () => {
  it('does not bring a copy back after the downloads were cleared while a check was installing it', async () => {
    const store = await deviceWithCopy();
    let installing = false;
    let finishStaging: () => void = () => {};
    const slowToWrite: OfflineStore = {
      ...store,
      stage: async (revision) => {
        installing = true;
        await new Promise<void>((resolve) => (finishStaging = resolve));
        return store.stage(revision);
      },
    };
    const { result } = await renderOpening(slowToWrite);
    await waitFor(() => expect(installing).toBe(true));

    let clearing: Promise<void> = Promise.resolve();
    act(() => {
      clearing = result.current.downloads.clearAll();
    });
    finishStaging();
    await act(() => clearing);
    await act(async () => {});

    expect(await store.list()).toEqual([]);
    expect(result.current.downloads.states).toEqual({});
  });

  it('does not bring a copy back after the person removed it while a check was installing it', async () => {
    const store = await deviceWithCopy();
    let installing = false;
    let finishStaging: () => void = () => {};
    const slowToWrite: OfflineStore = {
      ...store,
      stage: async (revision) => {
        installing = true;
        await new Promise<void>((resolve) => (finishStaging = resolve));
        return store.stage(revision);
      },
    };
    const { result } = await renderOpening(slowToWrite);
    await waitFor(() => expect(installing).toBe(true));

    let removing: Promise<void> = Promise.resolve();
    act(() => {
      removing = result.current.downloads.remove(eventId);
    });
    finishStaging();
    await act(() => removing);
    await act(async () => {});

    expect(await store.read(eventId)).toBeNull();
    expect(result.current.downloads.stateOf(eventId).status).toBe('not_downloaded');
  });
});

describe('syncing the copies when the platform says so (reconnection)', () => {
  function triggers() {
    const listeners = new Set<() => void>();
    return {
      subscribe: (listener: () => void) => {
        listeners.add(listener);
        return () => void listeners.delete(listener);
      },
      fire: () => listeners.forEach((listener) => listener()),
      listening: () => listeners.size,
    };
  }

  it('checks again when the connection comes back and the app was offline before', async () => {
    const store = await deviceWithCopy();
    const platform = triggers();
    let online = false;
    const { result } = await renderOpening(store, {
      syncTriggers: platform.subscribe,
      setup: (mock) => {
        const original = mock.client.offline.manifest.bind(mock.client.offline);
        vi.spyOn(mock.client.offline, 'manifest').mockImplementation((...args) =>
          online ? original(...args) : Promise.reject(new ApiError('network')),
        );
      },
    });
    await waitFor(() => expect(result.current.downloads.ready).toBe(true));
    await act(async () => {});
    expect((await store.read(eventId))?.manifest.validUntil).toBe('2026-11-30T13:00:00.000Z');

    online = true;
    act(() => platform.fire());

    await waitFor(async () =>
      expect((await store.read(eventId))?.manifest.validUntil).toBe(WEEK_FROM_NOW),
    );
  });

  it('leaves alone a copy the person is downloading at this moment', async () => {
    const store = await deviceWithCopy();
    const platform = triggers();
    let asked: ReturnType<typeof vi.spyOn> | undefined;
    const { result } = await renderOpening(store, {
      syncTriggers: platform.subscribe,
      setup: (mock) => {
        asked = vi.spyOn(mock.client.offline, 'manifest');
      },
    });
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.downloads.stateOf(eventId).status).toBe('ready'));

    // O download simulado leva alguns instantes; a conferência não pode entrar no meio.
    let download: Promise<void> = Promise.resolve();
    act(() => {
      download = result.current.downloads.download(eventId);
    });
    await waitFor(() =>
      expect(result.current.downloads.stateOf(eventId).status).toBe('downloading'),
    );
    act(() => platform.fire());
    await act(async () => {});
    expect(asked).toHaveBeenCalledTimes(2);

    await act(() => download);
    expect(result.current.downloads.stateOf(eventId).status).toBe('ready');
  });

  it('stops listening when the app goes away', async () => {
    const platform = triggers();
    const { unmount } = await renderOpening(await deviceWithCopy(), {
      syncTriggers: platform.subscribe,
    });
    await waitFor(() => expect(platform.listening()).toBe(1));

    unmount();

    expect(platform.listening()).toBe(0);
  });

  it('does not run two checks at once, but does not lose a request made meanwhile', async () => {
    const store = await deviceWithCopy();
    const platform = triggers();
    let release: () => void = () => {};
    const calls = { count: 0 };
    const { result } = await renderOpening(store, {
      syncTriggers: platform.subscribe,
      setup: (mock) => {
        const original = mock.client.offline.manifest.bind(mock.client.offline);
        vi.spyOn(mock.client.offline, 'manifest').mockImplementation(async (...args) => {
          calls.count += 1;
          if (calls.count === 1) await new Promise<void>((resolve) => (release = resolve));
          return original(...args);
        });
      },
    });
    await waitFor(() => expect(calls.count).toBe(1));

    act(() => {
      platform.fire();
      platform.fire();
    });
    expect(calls.count).toBe(1);
    await act(async () => release());

    await waitFor(() => expect(calls.count).toBe(2));
    await act(async () => {});
    expect(calls.count).toBe(2);
    expect(result.current.downloads.stateOf(eventId).status).toBe('ready');
  });
});

describe('syncing when the account changes meanwhile', () => {
  it('does not show the previous account a notice that belongs to another', async () => {
    const store = await deviceWithCopy();
    let answer: (error: ApiError) => void = () => {};
    const { result } = await renderOpening(store, {
      setup: (mock) => {
        vi.spyOn(mock.client.offline, 'manifest').mockImplementation(
          () => new Promise((_, reject) => (answer = reject)),
        );
      },
    });
    await waitFor(() => expect(result.current.downloads.ready).toBe(true));
    await act(async () => {});

    await act(async () => {
      await result.current.session.signUp('Nova Pessoa', 'nova@exemplo.invalid', '12345678');
    });
    await waitFor(() => expect(result.current.session.user?.displayName).toBe('Nova Pessoa'));
    await act(async () => answer(new ApiError('forbidden')));

    expect(result.current.downloads.notices).toEqual([]);
    expect(result.current.downloads.states).toEqual({});
  });
});

it.each([true, false])('reflects manual removal when content was cleared: %s', async (cleared) => {
  const store = await deviceWithCopy();
  const { result } = await renderOpening(
    {
      ...store,
      remove: async (id) => {
        if (cleared) await store.remove(id);
        throw new Error('locked');
      },
    },
    { setup: refuseWith('network') },
  );
  await waitFor(() => expect(result.current.downloads.stateOf(eventId).status).toBe('ready'));
  await act(() => result.current.downloads.remove(eventId));
  const state = result.current.downloads.stateOf(eventId);
  if (cleared) expect(state).toEqual({ status: 'not_downloaded' });
  else
    expect(state).toMatchObject({ status: 'failed', reason: 'storage', current: { revision: 1 } });
});
