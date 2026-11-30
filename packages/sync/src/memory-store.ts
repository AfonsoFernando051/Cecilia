import type { Payloads } from './manifest';
import type { OfflineStore, StoredRevision } from './offline-store';

interface MemoryStoreOptions {
  /** Simula falta de espaço ou erro de escrita. */
  readonly failOnStage?: boolean;
}

export interface InMemoryOfflineStore extends OfflineStore {
  stagedCount(): number;
}

const stagingKey = (eventId: string, revision: number) => `${eventId}@${revision}`;

/**
 * Adaptador em memória: usado em testes e no protótipo. Não persiste após reiniciar.
 */
export function createInMemoryOfflineStore(options: MemoryStoreOptions = {}): InMemoryOfflineStore {
  const staging = new Map<string, Payloads>();
  const current = new Map<string, StoredRevision>();

  return {
    async stage(eventId, revision, payloads) {
      if (options.failOnStage) throw new Error('storage unavailable');
      staging.set(stagingKey(eventId, revision), { ...payloads });
    },
    async commit(eventId, revision) {
      const key = stagingKey(eventId, revision);
      const payloads = staging.get(key);
      if (!payloads) return;
      current.set(eventId, { revision, payloads });
      staging.delete(key);
    },
    async discard(eventId, revision) {
      staging.delete(stagingKey(eventId, revision));
    },
    async read(eventId) {
      return current.get(eventId) ?? null;
    },
    async remove(eventId) {
      current.delete(eventId);
    },
    async clear() {
      current.clear();
      staging.clear();
    },
    stagedCount: () => staging.size,
  };
}
