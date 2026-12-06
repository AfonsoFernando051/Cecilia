import { copyOf, offlineStoreCases } from '@missa/sync/testing';
import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { createIndexedDbOfflineStore } from './indexeddb-offline-store';

describe('createIndexedDbOfflineStore', () => {
  for (const { name, run } of offlineStoreCases) {
    it(name, () => run(async () => createIndexedDbOfflineStore('account-1', new IDBFactory())));
  }

  it('keeps the copies after the app restarts', async () => {
    const browser = new IDBFactory();
    const before = createIndexedDbOfflineStore('account-1', browser);
    await before.stage(copyOf('e1', 2));
    await before.commit('e1', 2);

    const after = createIndexedDbOfflineStore('account-1', browser);

    expect(await after.list()).toEqual([copyOf('e1', 2)]);
  });

  it('does not show what an interrupted download left staged', async () => {
    const browser = new IDBFactory();
    const before = createIndexedDbOfflineStore('account-1', browser);
    await before.stage(copyOf('e1', 1));

    const after = createIndexedDbOfflineStore('account-1', browser);

    expect(await after.read('e1')).toBeNull();
    expect(await after.list()).toEqual([]);
  });

  it('keeps each account apart on the same device, and clears only its own', async () => {
    const browser = new IDBFactory();
    const first = createIndexedDbOfflineStore('account-1', browser);
    const second = createIndexedDbOfflineStore('account-2', browser);
    for (const store of [first, second]) {
      await store.stage(copyOf('e1', 1));
      await store.commit('e1', 1);
    }

    await first.clear();

    expect(await first.list()).toEqual([]);
    expect(await second.read('e1')).toEqual(copyOf('e1', 1));
  });

  it('opens the database again after a failure to open it', async () => {
    const browser = new IDBFactory();
    let failures = 1;
    const flaky = {
      open: (name: string, version?: number) => {
        if (failures-- <= 0) return browser.open(name, version);
        const request = {} as IDBOpenDBRequest;
        queueMicrotask(() => request.onerror?.(new Event('error')));
        return request;
      },
    } as IDBFactory;
    const store = createIndexedDbOfflineStore('account-1', flaky);

    await expect(store.list()).rejects.toThrow();

    expect(await store.list()).toEqual([]);
  });

  it('reports a browser without IndexedDB as an error, not a crash', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'indexedDB');
    Reflect.deleteProperty(globalThis, 'indexedDB');
    try {
      const store = createIndexedDbOfflineStore('account-1');

      await expect(store.list()).rejects.toThrow();
    } finally {
      if (original) Object.defineProperty(globalThis, 'indexedDB', original);
    }
  });
});
