import type { OfflineManifest, Payloads } from './manifest';

export interface StoredRevision {
  readonly manifest: OfflineManifest;
  readonly payloads: Payloads;
}

/**
 * Porta de armazenamento offline. Adaptadores: SQLite (mobile) e IndexedDB (web) em E6.
 * `stage` grava em área temporária; `commit` troca o ponteiro atual de forma atômica.
 */
export interface OfflineStore {
  stage(manifest: OfflineManifest, payloads: Payloads): Promise<void>;
  commit(eventId: string, revision: number): Promise<void>;
  discard(eventId: string, revision: number): Promise<void>;
  read(eventId: string): Promise<StoredRevision | null>;
  remove(eventId: string): Promise<void>;
  /** Limpa todos os dados locais da conta (logout, RF23). */
  clear(): Promise<void>;
}
