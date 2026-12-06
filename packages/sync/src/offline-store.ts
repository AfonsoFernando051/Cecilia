import type { OfflineManifest, Payloads } from './manifest';

export interface StoredRevision {
  readonly manifest: OfflineManifest;
  readonly payloads: Payloads;
  /** Quando a cópia foi baixada (ISO 8601, UTC). */
  readonly downloadedAt: string;
}

/**
 * Porta de armazenamento offline de uma conta. Adaptadores: IndexedDB (web) e SQLite
 * (mobile), ambos conferidos por `offlineStoreCases`; em memória para testes e demonstração.
 * `stage` grava em área temporária; `commit` troca a revisão atual do evento de forma atômica.
 */
export interface OfflineStore {
  stage(revision: StoredRevision): Promise<void>;
  commit(eventId: string, revision: number): Promise<void>;
  discard(eventId: string, revision: number): Promise<void>;
  read(eventId: string): Promise<StoredRevision | null>;
  /** A cópia atual de cada evento. */
  list(): Promise<readonly StoredRevision[]>;
  remove(eventId: string): Promise<void>;
  /** Limpa todos os dados locais da conta (logout, RF23). */
  clear(): Promise<void>;
}
