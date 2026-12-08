import { describe, expect, it } from 'vitest';
import { installRevision } from './install-revision';
import type { OfflineManifest } from './manifest';
import { createInMemoryOfflineStore } from './memory-store';

const hash = (content: string) => `h:${content}`;
const downloadedAt = '2026-12-01T12:00:00.000Z';

const manifestFor = (revision: number, content: string): OfflineManifest => ({
  eventId: 'e1',
  eventTitle: 'Missa de exemplo',
  revision,
  validUntil: '2026-12-08T12:00:00.000Z',
  items: [
    {
      itemKey: 'a',
      songVersionId: 'v1',
      hash: hash(content),
      songTitle: 'Exemplo',
      originalKey: 'C',
      eventKey: 'D',
      moment: 'entrance',
      momentName: null,
      referenceUrl: null,
    },
  ],
});

describe('installRevision', () => {
  it('stages, validates and then switches the current revision', async () => {
    const store = createInMemoryOfflineStore();

    const result = await installRevision({
      store,
      manifest: manifestFor(1, 'x'),
      payloads: { v1: 'x' },
      hash,
      downloadedAt,
    });

    expect(result).toEqual({ ok: true, value: 1 });
    expect(await store.read('e1')).toEqual({
      manifest: manifestFor(1, 'x'),
      payloads: { v1: 'x' },
      downloadedAt,
    });
  });

  it('keeps the previous revision when the new payload is corrupted', async () => {
    const store = createInMemoryOfflineStore();
    await installRevision({
      store,
      manifest: manifestFor(1, 'x'),
      payloads: { v1: 'x' },
      hash,
      downloadedAt,
    });

    const result = await installRevision({
      store,
      manifest: manifestFor(2, 'y'),
      payloads: { v1: 'corrompido' },
      hash,
      downloadedAt,
    });

    expect(result).toEqual({ ok: false, error: 'integrity' });
    expect(await store.read('e1')).toEqual({
      manifest: manifestFor(1, 'x'),
      payloads: { v1: 'x' },
      downloadedAt,
    });
  });

  it('keeps the previous revision and discards staging when storage fails', async () => {
    const store = createInMemoryOfflineStore({ failOnStage: true });

    const result = await installRevision({
      store,
      manifest: manifestFor(1, 'x'),
      payloads: { v1: 'x' },
      hash,
      downloadedAt,
    });

    expect(result).toEqual({ ok: false, error: 'storage' });
    expect(await store.read('e1')).toBeNull();
    expect(store.stagedCount()).toBe(0);
  });
});

describe('installRevision when the swap fails', () => {
  it('reports storage, discards what was staged and keeps the previous revision', async () => {
    const store = createInMemoryOfflineStore();
    await installRevision({
      store,
      manifest: manifestFor(1, 'x'),
      payloads: { v1: 'x' },
      hash,
      downloadedAt,
    });

    const result = await installRevision({
      store: { ...store, commit: () => Promise.reject(new Error('transaction aborted')) },
      manifest: manifestFor(2, 'y'),
      payloads: { v1: 'y' },
      hash,
      downloadedAt,
    });

    expect(result).toEqual({ ok: false, error: 'storage' });
    expect((await store.read('e1'))?.manifest.revision).toBe(1);
    expect(store.stagedCount()).toBe(0);
  });
});

describe('createInMemoryOfflineStore', () => {
  it('removes an event and everything of an account on clear', async () => {
    const store = createInMemoryOfflineStore();
    await installRevision({
      store,
      manifest: manifestFor(1, 'x'),
      payloads: { v1: 'x' },
      hash,
      downloadedAt,
    });

    await store.remove('e1');
    expect(await store.read('e1')).toBeNull();

    await installRevision({
      store,
      manifest: manifestFor(1, 'x'),
      payloads: { v1: 'x' },
      hash,
      downloadedAt,
    });
    await store.clear();
    expect(await store.read('e1')).toBeNull();
  });

  it('ignores commits without staged content', async () => {
    const store = createInMemoryOfflineStore();
    await store.commit('e1', 9);
    expect(await store.read('e1')).toBeNull();
  });
});
