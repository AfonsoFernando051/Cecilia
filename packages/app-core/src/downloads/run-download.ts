import { isApiError, type ApiClient } from '@missa/api-client';
import {
  installRevision,
  type DownloadEvent,
  type DownloadFailure,
  type OfflineStore,
  type HashFunction,
} from '@missa/sync';
import { payloadBytes } from './payload-size';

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

function failureOf(error: unknown): DownloadFailure {
  if (isApiError(error) && (error.kind === 'forbidden' || error.kind === 'not_found')) {
    return 'access_revoked';
  }
  return 'network';
}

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
    const result = await installRevision({ store, manifest, payloads, hash, downloadedAt });
    if (!result.ok) {
      dispatch({ type: 'failed', reason: result.error });
      return;
    }
    dispatch({
      type: 'succeeded',
      installed: {
        revision: result.value,
        eventTitle: manifest.eventTitle,
        downloadedAt,
        validUntil: manifest.validUntil,
        sizeBytes: payloadBytes(payloads),
      },
    });
  } catch (error) {
    dispatch({ type: 'failed', reason: failureOf(error) });
  }
}
