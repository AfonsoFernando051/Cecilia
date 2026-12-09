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
 * Adaptador em memória: usado em testes e na demonstração. Não persiste após reiniciar.
 */
export function createInMemoryOfflineStore(options: MemoryStoreOptions = {}): InMemoryOfflineStore {
  const staging = new Map<string, StoredRevision>();
  const current = new Map<string, StoredRevision>();

  return {
    async stage(revision) {
      if (options.failOnStage) throw new Error('storage unavailable');
      const { manifest, payloads } = revision;
      staging.set(stagingKey(manifest.eventId, manifest.revision), {
        ...revision,
        payloads: { ...payloads },
      });
    },
    async commit(eventId, revision) {
      const key = stagingKey(eventId, revision);
      const staged = staging.get(key);
      if (!staged) return;
      current.set(eventId, staged);
      staging.delete(key);
    },
    async discard(eventId, revision) {
      staging.delete(stagingKey(eventId, revision));
    },
    async read(eventId) {
      return current.get(eventId) ?? null;
    },
    async list() {
      return [...current.values()];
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
