import { ApiError, type OfflineApi, type OfflineManifestDto } from '@missa/api-client';
import { mockHash } from '@missa/api-client/mock';
import {
  createInMemoryOfflineStore,
  downloadReducer,
  initialDownloadState,
  type DownloadEvent,
  type DownloadState,
  type OfflineStore,
  type StoredRevision,
} from '@missa/sync';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CopyNotice } from './copy-notice';
import { syncCopies } from './sync-copies';

const NOW = new Date('2026-12-06T12:00:00.000Z');
const WEEK_FROM_NOW = '2026-12-13T12:00:00.000Z';
const OLD_VALIDITY = '2026-12-08T12:00:00.000Z';

const payloadOf = (n: number) => `[G]Texto fictício ${n}`;

interface Package {
  readonly manifest: OfflineManifestDto;
  readonly payloads: Record<string, string>;
}

function packageOf(
  eventId: string,
  revision: number,
  songs: readonly number[],
  validUntil = WEEK_FROM_NOW,
): Package {
  return {
    manifest: {
      eventId,
      eventTitle: `Missa ${eventId}`,
      revision,
      validUntil,
      items: songs.map((n) => ({
        itemKey: `item-${n}`,
        songVersionId: `version-${n}`,
        hash: mockHash(payloadOf(n)),
        songTitle: `Canto ${n} (fictício)`,
        originalKey: 'G',
        eventKey: 'G',
        moment: null,
        momentName: null,
        links: { youtube: null, spotify: null },
      })),
    },
    payloads: Object.fromEntries(songs.map((n) => [`version-${n}`, payloadOf(n)])),
  };
}

/** O que o servidor responde por evento: um pacote, ou o erro que a API daria. */
class FakeServer implements OfflineApi {
  readonly answers = new Map<string, Package | ApiError>();
  readonly asked: string[] = [];

  manifest(eventId: string) {
    this.asked.push(eventId);
    const answer = this.answers.get(eventId);
    if (answer instanceof ApiError) return Promise.reject(answer);
    return answer ? Promise.resolve(answer) : Promise.reject(new ApiError('network'));
  }
}

async function keep(store: OfflineStore, pack: Package, validUntil?: string) {
  const copy: StoredRevision = {
    manifest: { ...pack.manifest, validUntil: validUntil ?? pack.manifest.validUntil },
    payloads: pack.payloads,
    downloadedAt: '2026-12-01T12:00:00.000Z',
  };
  await store.stage(copy);
  await store.commit(copy.manifest.eventId, copy.manifest.revision);
}

describe('syncCopies (RF22, BR12, ADR-004)', () => {
  let server: FakeServer;
  let store: OfflineStore;
  let events: Record<string, DownloadEvent[]>;
  let notices: CopyNotice[];

  beforeEach(() => {
    server = new FakeServer();
    store = createInMemoryOfflineStore();
    events = {};
    notices = [];
  });

  const sync = (overrides: { skip?: (eventId: string) => boolean; store?: OfflineStore } = {}) =>
    syncCopies({
      offline: server,
      playlists: {
        offlinePackage: () => Promise.reject(new ApiError('network')),
        list: () => Promise.reject(new ApiError('network')),
      },
      store: overrides.store ?? store,
      hash: mockHash,
      now: () => NOW,
      dispatchFor: (eventId) => (event) => (events[eventId] ??= []).push(event),
      onRemoved: (notice) => notices.push(notice),
      skip: overrides.skip ?? (() => false),
      exclusive: (work) => work(),
    });

  /** O que a tela mostra, partindo do que mostrava antes (por padrão, nada baixado). */
  const stateOf = (eventId: string, before: DownloadState = initialDownloadState): DownloadState =>
    (events[eventId] ?? []).reduce(downloadReducer, before);

  /** Como a tela mostra uma cópia que já estava no aparelho ao abrir o app. */
  const showing = (revision: number): DownloadState => ({
    status: 'ready',
    current: {
      revision,
      eventTitle: 'Missa e1',
      downloadedAt: '2026-12-01T12:00:00.000Z',
      validUntil: WEEK_FROM_NOW,
      sizeBytes: 10,
    },
    latestRevision: revision,
  });

  it('does nothing and asks nothing when the device has no copy', async () => {
    await sync();

    expect(server.asked).toEqual([]);
    expect(notices).toEqual([]);
  });

  it('asks only for what the device may keep', async () => {
    await keep(store, packageOf('e1', 1, [1]));
    server.answers.set('e1', packageOf('e1', 1, [1]));

    await sync();

    expect(server.asked).toEqual(['e1']);
  });

  describe('a newer revision', () => {
    it('installs it by itself and tells the screen', async () => {
      await keep(store, packageOf('e1', 1, [1, 2]));
      server.answers.set('e1', packageOf('e1', 2, [1, 3]));

      await sync();

      const copy = await store.read('e1');
      expect(copy?.manifest.revision).toBe(2);
      expect(Object.keys(copy?.payloads ?? {}).sort()).toEqual(['version-1', 'version-3']);
      expect(copy?.downloadedAt).toBe(NOW.toISOString());
      expect(stateOf('e1')).toMatchObject({ status: 'ready', current: { revision: 2 } });
      expect(notices).toEqual([]);
    });

    it('keeps the last valid copy when the new one arrives corrupted', async () => {
      await keep(store, packageOf('e1', 1, [1]));
      const damaged = packageOf('e1', 2, [1]);
      server.answers.set('e1', { ...damaged, payloads: { 'version-1': '[G]Texto adulterado' } });

      await sync();

      expect((await store.read('e1'))?.manifest.revision).toBe(1);
      expect(stateOf('e1', showing(1))).toMatchObject({
        status: 'failed',
        reason: 'integrity',
        current: { revision: 1 },
      });
    });

    it('keeps the last valid copy when the device cannot write the new one', async () => {
      await keep(store, packageOf('e1', 1, [1]));
      server.answers.set('e1', packageOf('e1', 2, [1]));
      const failing: OfflineStore = {
        ...store,
        stage: () => Promise.reject(new Error('quota exceeded')),
      };

      await sync({ store: failing });

      expect((await store.read('e1'))?.manifest.revision).toBe(1);
      expect(stateOf('e1', showing(1))).toMatchObject({
        status: 'failed',
        reason: 'storage',
        current: { revision: 1 },
      });
    });

    it('keeps the last valid copy when the swap itself fails', async () => {
      await keep(store, packageOf('e1', 1, [1]));
      server.answers.set('e1', packageOf('e1', 2, [1]));
      const failing: OfflineStore = {
        ...store,
        commit: () => Promise.reject(new Error('transaction aborted')),
      };

      await sync({ store: failing });

      expect((await store.read('e1'))?.manifest.revision).toBe(1);
      expect(stateOf('e1', showing(1))).toMatchObject({
        status: 'failed',
        reason: 'storage',
        current: { revision: 1 },
      });
    });
  });

  describe('the same revision (validity renewal, DEM-006)', () => {
    it('renews the validity of a copy that is still current', async () => {
      await keep(store, packageOf('e1', 1, [1]), OLD_VALIDITY);
      server.answers.set('e1', packageOf('e1', 1, [1]));

      await sync();

      expect((await store.read('e1'))?.manifest.validUntil).toBe(WEEK_FROM_NOW);
      expect(stateOf('e1')).toMatchObject({
        status: 'ready',
        current: { revision: 1, validUntil: WEEK_FROM_NOW },
      });
    });

    it('renews a copy that had already expired, now that there is a connection', async () => {
      await keep(store, packageOf('e1', 1, [1]), '2026-12-05T12:00:00.000Z');
      server.answers.set('e1', packageOf('e1', 1, [1]));

      await sync();

      expect((await store.read('e1'))?.manifest.validUntil).toBe(WEEK_FROM_NOW);
    });

    it('takes the validity the server gives, even a shorter one', async () => {
      await keep(store, packageOf('e1', 1, [1]), WEEK_FROM_NOW);
      server.answers.set('e1', packageOf('e1', 1, [1], '2026-12-07T23:59:59.999Z'));

      await sync();

      expect((await store.read('e1'))?.manifest.validUntil).toBe('2026-12-07T23:59:59.999Z');
    });

    it('does not trade the copy for an older revision the server went back to', async () => {
      await keep(store, packageOf('e1', 5, [1]), OLD_VALIDITY);
      server.answers.set('e1', packageOf('e1', 4, [1]));

      await sync();

      expect((await store.read('e1'))?.manifest).toMatchObject({
        revision: 5,
        validUntil: OLD_VALIDITY,
      });
      expect(events.e1).toBeUndefined();
    });
  });

  describe('a song the server stopped delivering (BR12, RF09)', () => {
    beforeEach(async () => {
      await keep(store, packageOf('e1', 1, [1, 2]));
      server.answers.set('e1', packageOf('e1', 1, [1]));
    });

    it('erases the whole copy from the device', async () => {
      await sync();

      expect(await store.read('e1')).toBeNull();
      expect(await store.list()).toEqual([]);
    });

    it('invalidates the copy on screen and tells the person which one it was', async () => {
      await sync();

      expect(stateOf('e1')).toEqual({
        status: 'failed',
        reason: 'content_withdrawn',
        current: null,
      });
      expect(notices).toEqual([
        { eventId: 'e1', eventTitle: 'Missa e1', reason: 'content_withdrawn' },
      ]);
    });
  });

  describe('revoked access (BR12)', () => {
    beforeEach(async () => {
      await keep(store, packageOf('e1', 1, [1]));
    });

    it('erases the copy when the server answers forbidden', async () => {
      server.answers.set('e1', new ApiError('forbidden'));

      await sync();

      expect(await store.read('e1')).toBeNull();
      expect(stateOf('e1')).toEqual({
        status: 'failed',
        reason: 'access_revoked',
        current: null,
      });
      expect(notices).toEqual([
        { eventId: 'e1', eventTitle: 'Missa e1', reason: 'access_revoked' },
      ]);
    });

    it('erases only the revoked copy and still brings the others up to date', async () => {
      await keep(store, packageOf('e2', 1, [2]));
      server.answers.set('e1', new ApiError('forbidden'));
      server.answers.set('e2', packageOf('e2', 2, [2]));

      await sync();

      expect(await store.read('e1')).toBeNull();
      expect((await store.read('e2'))?.manifest.revision).toBe(2);
    });

    it('keeps trying later when the device cannot erase the copy, and says nothing yet', async () => {
      server.answers.set('e1', new ApiError('forbidden'));
      const failing: OfflineStore = { ...store, remove: () => Promise.reject(new Error('locked')) };

      await sync({ store: failing });

      expect(await store.read('e1')).not.toBeNull();
      expect(notices).toEqual([]);
      expect(events.e1).toBeUndefined();
    });
  });

  describe('anything that is not a clear answer keeps the copy (ADR-004)', () => {
    it.each([
      'network',
      'server',
      'unauthorized',
      'rate_limited',
      'unavailable',
      'not_found',
    ] as const)('keeps the copy untouched when the call fails with %s', async (kind) => {
      await keep(store, packageOf('e1', 1, [1]), OLD_VALIDITY);
      server.answers.set('e1', new ApiError(kind));

      await sync();

      expect(await store.read('e1')).toMatchObject({
        manifest: { revision: 1, validUntil: OLD_VALIDITY },
      });
      expect(events.e1).toBeUndefined();
      expect(notices).toEqual([]);
    });

    it('keeps the copy when the server answers something the app does not understand', async () => {
      await keep(store, packageOf('e1', 1, [1]));
      vi.spyOn(server, 'manifest').mockRejectedValueOnce(new TypeError('Failed to fetch'));

      await sync();

      expect((await store.read('e1'))?.manifest.revision).toBe(1);
      expect(notices).toEqual([]);
    });

    it('goes on to the next copy after one fails', async () => {
      await keep(store, packageOf('e1', 1, [1]));
      await keep(store, packageOf('e2', 1, [2]));
      server.answers.set('e1', new ApiError('server'));
      server.answers.set('e2', packageOf('e2', 2, [2]));

      await sync();

      expect((await store.read('e1'))?.manifest.revision).toBe(1);
      expect((await store.read('e2'))?.manifest.revision).toBe(2);
    });
  });

  it('does not bring back a copy the person removed while the server was answering', async () => {
    await keep(store, packageOf('e1', 1, [1]));
    server.answers.set('e1', packageOf('e1', 2, [1]));
    const answer = server.manifest.bind(server);
    vi.spyOn(server, 'manifest').mockImplementation(async (...args) => {
      await store.remove('e1');
      return answer(...args);
    });

    await sync();

    expect(await store.read('e1')).toBeNull();
    expect(events.e1).toBeUndefined();
  });

  it('does not warn about a withdrawn song of a copy the person had already removed', async () => {
    await keep(store, packageOf('e1', 1, [1, 2]));
    server.answers.set('e1', packageOf('e1', 1, [1]));
    const answer = server.manifest.bind(server);
    vi.spyOn(server, 'manifest').mockImplementation(async (...args) => {
      await store.remove('e1');
      return answer(...args);
    });

    await sync();

    expect(notices).toEqual([]);
  });

  it('leaves alone a copy that is being downloaded at this moment', async () => {
    await keep(store, packageOf('e1', 1, [1]));
    server.answers.set('e1', packageOf('e1', 2, [1]));

    await sync({ skip: (eventId) => eventId === 'e1' });

    expect(server.asked).toEqual([]);
    expect((await store.read('e1'))?.manifest.revision).toBe(1);
  });
});
