import { createMockApiClient, mockHash, MOCK_IDS } from '@missa/api-client/mock';
import {
  createInMemoryOfflineStore,
  downloadReducer,
  initialDownloadState,
  type DownloadEvent,
} from '@missa/sync';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { runDownload } from './run-download';

const write = (work: () => Promise<void>) => work();
const now = () => new Date('2026-11-30T12:00:00.000Z');

describe('runDownload', () => {
  let mock: ReturnType<typeof createMockApiClient>;
  let events: DownloadEvent[];

  beforeEach(async () => {
    mock = createMockApiClient({ latencyMs: 0, now });
    await mock.controls.signInAs(MOCK_IDS.users.ana);
    events = [];
  });

  const finalState = () => events.reduce(downloadReducer, initialDownloadState);

  it('asks for what may be kept on the device, not for what may only be read', async () => {
    const manifest = vi.spyOn(mock.client.offline, 'manifest');

    await runDownload({
      api: mock.client,
      store: createInMemoryOfflineStore(),
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    });

    expect(manifest).toHaveBeenCalledWith(MOCK_IDS.events.sundayMass, 'download');
  });

  it('keeps the validity the server gave to the copy (DEM-006)', async () => {
    await runDownload({
      api: mock.client,
      store: createInMemoryOfflineStore(),
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    });

    expect(finalState()).toMatchObject({
      status: 'ready',
      current: { validUntil: '2026-12-07T12:00:00.000Z', eventTitle: 'Missa das 10h' },
    });
  });

  it('downloads the published revision into the local store', async () => {
    const store = createInMemoryOfflineStore();

    await runDownload({
      api: mock.client,
      store,
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    });

    expect(finalState()).toMatchObject({ status: 'ready', current: { revision: 1 } });
    const { payloads } = await mock.client.offline.manifest(MOCK_IDS.events.sundayMass);
    const bytes = new TextEncoder().encode(Object.values(payloads).join('')).length;
    expect(finalState()).toMatchObject({ current: { sizeBytes: bytes } });
    expect(events.filter((e) => e.type === 'progress').length).toBeGreaterThan(0);
    expect((await store.read(MOCK_IDS.events.sundayMass))?.manifest.revision).toBe(1);
  });

  it('reports a network failure and keeps the previous copy', async () => {
    const store = createInMemoryOfflineStore();
    const options = {
      api: mock.client,
      store,
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event: DownloadEvent) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    };
    await runDownload(options);
    mock.controls.set({ offline: true });

    await runDownload(options);

    expect(finalState()).toMatchObject({
      status: 'failed',
      reason: 'network',
      current: { revision: 1 },
    });
    expect((await store.read(MOCK_IDS.events.sundayMass))?.manifest.revision).toBe(1);
  });

  it('invalidates the local copy when access was revoked', async () => {
    const store = createInMemoryOfflineStore();
    mock.controls.set({ failNext: 'forbidden' });

    await runDownload({
      api: mock.client,
      store,
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    });

    expect(finalState()).toEqual({ status: 'failed', reason: 'access_revoked', current: null });
  });

  it('also erases the copy from the device when access was revoked, not only from the screen', async () => {
    const store = createInMemoryOfflineStore();
    const options = {
      api: mock.client,
      store,
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event: DownloadEvent) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    };
    await runDownload(options);
    mock.controls.set({ failNext: 'forbidden' });

    await runDownload(options);

    expect(await store.read(MOCK_IDS.events.sundayMass)).toBeNull();
  });

  it('keeps the copy on the device when the server does not find the event (404 proves nothing, ADR-019)', async () => {
    const store = createInMemoryOfflineStore();
    const options = {
      api: mock.client,
      store,
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event: DownloadEvent) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    };
    await runDownload(options);
    mock.controls.set({ failNext: 'not_found' });

    await runDownload(options);

    expect(await store.read(MOCK_IDS.events.sundayMass)).not.toBeNull();
    expect(finalState()).toMatchObject({ status: 'failed', reason: 'network' });
  });

  it('reports storage when the revoked copy cannot be erased from the device', async () => {
    const store = createInMemoryOfflineStore();
    mock.controls.set({ failNext: 'forbidden' });

    await runDownload({
      api: mock.client,
      store: { ...store, remove: () => Promise.reject(new Error('locked')) },
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    });

    expect(finalState()).toMatchObject({ status: 'failed', reason: 'storage' });
  });

  it('fails as storage when the local store cannot write', async () => {
    await runDownload({
      api: mock.client,
      store: createInMemoryOfflineStore({ failOnStage: true }),
      eventId: MOCK_IDS.events.sundayMass,
      dispatch: (event) => events.push(event),
      write,
      now,
      progressDelayMs: 0,
      hash: mockHash,
    });

    expect(finalState()).toMatchObject({ status: 'failed', reason: 'storage' });
  });
});
