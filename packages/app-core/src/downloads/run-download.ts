import type { ApiClient } from '@missa/api-client';
import type { DownloadEvent, HashFunction, OfflineStore } from '@missa/sync';
import { isAccessRevoked } from './access-revoked';
import { installAndReport } from './install-and-report';

export interface RunDownloadOptions {
  readonly api: ApiClient;
  readonly store: OfflineStore;
  readonly eventId: string;
  readonly dispatch: (event: DownloadEvent) => void;
  readonly now: () => Date;
  readonly hash: HashFunction;
  /** Atraso entre etapas de progresso simuladas. */
  readonly progressDelayMs: number;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Download simulado de um repertório publicado: busca o manifesto, valida e instala
 * de forma atômica no armazenamento local (memória no protótipo).
 */
export async function runDownload(options: RunDownloadOptions): Promise<void> {
  const { api, store, eventId, dispatch, now, hash, progressDelayMs } = options;
  dispatch({ type: 'start' });
  try {
    // Guardar no aparelho só vale para o que a autorização concede (ADR-014).
    const { manifest, payloads } = await api.offline.manifest(eventId, 'download');
    for (const progress of [0.35, 0.7]) {
      await wait(progressDelayMs);
      dispatch({ type: 'progress', progress });
    }
    const downloadedAt = now().toISOString();
    await installAndReport({ store, manifest, payloads, hash, downloadedAt, dispatch });
  } catch (error) {
    if (!isAccessRevoked(error)) {
      dispatch({ type: 'failed', reason: 'network' });
      return;
    }
    // Revogado: a cópia some do aparelho, não só da tela (BR12).
    try {
      await store.remove(eventId);
    } catch {
      dispatch({ type: 'failed', reason: 'storage' });
      return;
    }
    dispatch({ type: 'failed', reason: 'access_revoked' });
  }
}
