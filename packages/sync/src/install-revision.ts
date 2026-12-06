import {
  validateManifest,
  type HashFunction,
  type OfflineManifest,
  type Payloads,
} from './manifest';
import type { OfflineStore } from './offline-store';

export interface InstallInput {
  readonly store: OfflineStore;
  readonly manifest: OfflineManifest;
  readonly payloads: Payloads;
  readonly hash: HashFunction;
  /** Quando a cópia foi baixada (ISO 8601, UTC). */
  readonly downloadedAt: string;
}

export type InstallResult =
  | { readonly ok: true; readonly value: number }
  | { readonly ok: false; readonly error: 'integrity' | 'storage' };

/**
 * Valida, grava em staging e só então troca a revisão atual.
 * Qualquer falha mantém a cópia anterior intacta (ADR-004, RF22).
 */
export async function installRevision(input: InstallInput): Promise<InstallResult> {
  const { store, manifest, payloads, hash, downloadedAt } = input;
  if (!validateManifest(manifest, payloads, hash).ok) return { ok: false, error: 'integrity' };

  try {
    await store.stage({ manifest, payloads, downloadedAt });
    await store.commit(manifest.eventId, manifest.revision);
  } catch {
    await store.discard(manifest.eventId, manifest.revision);
    return { ok: false, error: 'storage' };
  }
  return { ok: true, value: manifest.revision };
}
