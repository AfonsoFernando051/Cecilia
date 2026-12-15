import type { OfflineStore, StoredRevision } from '@missa/sync';

const CURRENT = 'current';
const STAGING = 'staging';
const SCHEMA_VERSION = 1;

/** O que o IndexedDB guarda: a cópia e a chave de cada área. */
type CurrentRecord = StoredRevision & { readonly eventId: string };
type StagedRecord = StoredRevision & { readonly key: string };

type ClearedRecord = { readonly eventId: string; readonly cleared: true };
type CurrentEntry = CurrentRecord | ClearedRecord;
type StagedEntry = StagedRecord | (ClearedRecord & { readonly key: string });

const stagingKey = (eventId: string, revision: number) => `${eventId}@${revision}`;

const settled = <Result>(request: IDBRequest<Result>): Promise<Result> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });

/** A transação só vale quando termina por inteiro: é o que torna o `commit` atômico. */
const finished = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB failed'));
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB aborted'));
  });

function openDatabase(name: string, factory: IDBFactory): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, SCHEMA_VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(CURRENT, { keyPath: 'eventId' });
      request.result.createObjectStore(STAGING, { keyPath: 'key' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB could not be opened'));
  });
}

/** O que sai do banco: a cópia, sem as chaves internas. */
function revisionOf({ manifest, payloads, downloadedAt }: StoredRevision): StoredRevision {
  return { manifest, payloads, downloadedAt };
}

/**
 * Cópias offline de uma conta no IndexedDB do navegador (ADR-004, ADR-016). Cada conta tem o
 * seu banco, e o banco só é aberto quando se usa. `stage` grava numa área temporária e
 * `commit` a promove numa única transação, então uma queda no meio nunca deixa meia cópia.
 */
export function createIndexedDbOfflineStore(accountId: string, factory?: IDBFactory): OfflineStore {
  let opened: Promise<IDBDatabase> | null = null;
  const database = () => {
    // O navegador só é consultado ao usar; uma falha não fica guardada, para tentar de novo.
    opened ??= openDatabase(`missa-offline-${accountId}`, factory ?? indexedDB).catch(
      (error: unknown) => {
        opened = null;
        throw error;
      },
    );
    return opened;
  };

  async function transact<Result>(
    stores: readonly string[],
    mode: IDBTransactionMode,
    work: (transaction: IDBTransaction) => Promise<Result>,
  ): Promise<Result> {
    const transaction = (await database()).transaction([...stores], mode);
    const done = finished(transaction);
    const [result] = await Promise.all([work(transaction), done]);
    return result;
  }

  return {
    stage: (revision) =>
      transact([STAGING], 'readwrite', async (transaction) => {
        const { eventId, revision: number } = revision.manifest;
        const record: StagedRecord = { ...revision, key: stagingKey(eventId, number) };
        await settled(transaction.objectStore(STAGING).put(record));
      }),

    commit: (eventId, revision) =>
      transact([STAGING, CURRENT], 'readwrite', async (transaction) => {
        const staging = transaction.objectStore(STAGING);
        const key = stagingKey(eventId, revision);
        const staged = await settled<StagedEntry | undefined>(staging.get(key));
        if (!staged || 'cleared' in staged) return;
        const record: CurrentRecord = { ...revisionOf(staged), eventId };
        await settled(transaction.objectStore(CURRENT).put(record));
        await settled(staging.delete(key));
      }),

    discard: (eventId, revision) =>
      transact([STAGING], 'readwrite', async (transaction) => {
        await settled(transaction.objectStore(STAGING).delete(stagingKey(eventId, revision)));
      }),

    read: (eventId) =>
      transact([CURRENT], 'readonly', async (transaction) => {
        const found = await settled<CurrentEntry | undefined>(
          transaction.objectStore(CURRENT).get(eventId),
        );
        return found && !('cleared' in found) ? revisionOf(found) : null;
      }),

    list: () =>
      transact([CURRENT], 'readonly', async (transaction) => {
        const all = await settled<CurrentEntry[]>(transaction.objectStore(CURRENT).getAll());
        return all.flatMap((entry) => ('cleared' in entry ? [] : [revisionOf(entry)]));
      }),

    async remove(eventId) {
      // Primeiro substitui o conteúdo por chaves vazias. Uma falha na segunda transação
      // não pode devolver a cópia nem permitir a promoção de uma revisão antiga.
      const keys = await transact([CURRENT, STAGING], 'readwrite', async (transaction) => {
        const staging = transaction.objectStore(STAGING);
        const cleared: ClearedRecord = { eventId, cleared: true };
        await settled(transaction.objectStore(CURRENT).put(cleared));
        const keys = (await settled(staging.getAllKeys())).filter(
          (key) => typeof key === 'string' && key.slice(0, key.lastIndexOf('@')) === eventId,
        );
        for (const key of keys) await settled(staging.put({ ...cleared, key }));
        return keys;
      });
      await transact([CURRENT, STAGING], 'readwrite', async (transaction) => {
        const discardCleared = async (store: IDBObjectStore, key: IDBValidKey) => {
          const record = await settled<CurrentEntry | StagedEntry | undefined>(store.get(key));
          if (record && 'cleared' in record) await settled(store.delete(key));
        };
        await discardCleared(transaction.objectStore(CURRENT), eventId);
        for (const key of keys) await discardCleared(transaction.objectStore(STAGING), key);
      });
    },

    clear: () =>
      transact([CURRENT, STAGING], 'readwrite', async (transaction) => {
        await settled(transaction.objectStore(CURRENT).clear());
        await settled(transaction.objectStore(STAGING).clear());
      }),
  };
}
