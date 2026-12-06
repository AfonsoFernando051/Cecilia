import { describe, expect, it } from 'vitest';
import { createInMemoryOfflineStore } from './memory-store';
import { offlineStoreCases } from './offline-store-contract';

describe('createInMemoryOfflineStore', () => {
  for (const { name, run } of offlineStoreCases) {
    it(name, () => run(async () => createInMemoryOfflineStore()));
  }

  it('does not share what it keeps with the caller', async () => {
    const store = createInMemoryOfflineStore();
    const payloads: Record<string, string> = { v1: 'x' };
    await store.stage({
      manifest: {
        eventId: 'e1',
        eventTitle: 'Missa',
        revision: 1,
        validUntil: '2026-12-08T12:00:00.000Z',
        items: [],
      },
      payloads,
      downloadedAt: '2026-12-01T12:00:00.000Z',
    });
    await store.commit('e1', 1);

    payloads.v1 = 'alterado';

    expect((await store.read('e1'))?.payloads).toEqual({ v1: 'x' });
  });
});
