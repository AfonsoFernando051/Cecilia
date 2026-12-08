import type { OfflineManifest } from './manifest';
import type { OfflineStore, StoredRevision } from './offline-store';

/**
 * Casos que todo adaptador de `OfflineStore` precisa cumprir (ADR-004, ADR-016). Cada
 * plataforma os roda com o seu executor de testes sobre o seu armazenamento real.
 * Não depende de nenhum executor: uma falha é uma exceção.
 */
export interface OfflineStoreCase {
  readonly name: string;
  readonly run: (create: () => Promise<OfflineStore>) => Promise<void>;
}

function check(condition: boolean, message: string): void {
  if (!condition) throw new Error(message);
}

const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

function manifestOf(eventId: string, revision: number): OfflineManifest {
  return {
    eventId,
    eventTitle: `Missa ${eventId}`,
    revision,
    validUntil: '2026-12-08T12:00:00.000Z',
    items: [
      {
        itemKey: 'k1',
        songVersionId: `${eventId}-v1`,
        hash: 'a'.repeat(64),
        songTitle: 'Luz da Manhã ♯',
        originalKey: 'G',
        eventKey: 'A',
        moment: 'entrance',
        momentName: null,
        referenceUrl: null,
      },
    ],
  };
}

/** Uma cópia com acentos e símbolos, para provar que o texto volta idêntico. */
export const copyOf = (eventId: string, revision: number): StoredRevision => ({
  manifest: manifestOf(eventId, revision),
  payloads: { [`${eventId}-v1`]: `{title: Glória ♯ ${revision}}\n[C♯m]Ó Senhor 🎵` },
  downloadedAt: '2026-12-01T12:00:00.000Z',
});

const install = async (store: OfflineStore, revision: StoredRevision) => {
  await store.stage(revision);
  await store.commit(revision.manifest.eventId, revision.manifest.revision);
};

export const offlineStoreCases: readonly OfflineStoreCase[] = [
  {
    name: 'has no copy before anything is installed',
    run: async (create) => {
      const store = await create();
      check((await store.read('e1')) === null, 'read should be null');
      check((await store.list()).length === 0, 'list should be empty');
    },
  },
  {
    name: 'only shows a revision after it is committed, exactly as it was staged',
    run: async (create) => {
      const store = await create();
      await store.stage(copyOf('e1', 1));
      check((await store.read('e1')) === null, 'a staged copy must not be readable');
      check((await store.list()).length === 0, 'a staged copy must not be listed');

      await store.commit('e1', 1);
      check(same(await store.read('e1'), copyOf('e1', 1)), 'the committed copy should match');
    },
  },
  {
    name: 'replaces the previous revision when a newer one is committed',
    run: async (create) => {
      const store = await create();
      await install(store, copyOf('e1', 1));
      await install(store, copyOf('e1', 2));
      const found = await store.read('e1');
      check(found?.manifest.revision === 2, 'the newer revision should be current');
      check((await store.list()).length === 1, 'there is one current copy per event');
    },
  },
  {
    name: 'keeps the current revision when the staged one is discarded',
    run: async (create) => {
      const store = await create();
      await install(store, copyOf('e1', 1));
      await store.stage(copyOf('e1', 2));
      await store.discard('e1', 2);
      await store.commit('e1', 2);
      check((await store.read('e1'))?.manifest.revision === 1, 'revision 1 should remain');
    },
  },
  {
    name: 'ignores a commit without staged content',
    run: async (create) => {
      const store = await create();
      await install(store, copyOf('e1', 1));
      await store.commit('e1', 9);
      check((await store.read('e1'))?.manifest.revision === 1, 'revision 1 should remain');
    },
  },
  {
    name: 'lists the current copy of every event',
    run: async (create) => {
      const store = await create();
      await install(store, copyOf('e1', 1));
      await install(store, copyOf('e2', 3));
      const listed = (await store.list()).map((copy) => copy.manifest.eventId).sort();
      check(same(listed, ['e1', 'e2']), `unexpected list ${JSON.stringify(listed)}`);
    },
  },
  {
    name: 'removes only the event asked for',
    run: async (create) => {
      const store = await create();
      await install(store, copyOf('e1', 1));
      await install(store, copyOf('e2', 1));
      await store.remove('e1');
      check((await store.read('e1')) === null, 'e1 should be gone');
      check((await store.read('e2')) !== null, 'e2 should remain');
    },
  },
  {
    name: 'clears the current and the staged copies',
    run: async (create) => {
      const store = await create();
      await install(store, copyOf('e1', 1));
      await store.stage(copyOf('e2', 1));
      await store.clear();
      await store.commit('e2', 1);
      check((await store.list()).length === 0, 'nothing should remain after clear');
    },
  },
];
