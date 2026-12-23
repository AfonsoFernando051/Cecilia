import type { DownloadEvent, HashFunction, OfflineKind, OfflineStore } from '@missa/sync';
import { fetchPackage, removedByServer, type CopySource } from './fetch-package';
import { installAndReport } from './install-and-report';

export interface RunDownloadOptions {
  readonly api: CopySource;
  /** O repertório de um evento (padrão) ou uma playlist; `eventId` é o id de qualquer um deles. */
  readonly kind?: OfflineKind;
  readonly store: OfflineStore;
  readonly eventId: string;
  readonly dispatch: (event: DownloadEvent) => void;
  /** Serializa a escrita com a limpeza e descarta respostas de downloads já invalidados. */
  readonly write: (work: () => Promise<void>) => Promise<void>;
  readonly now: () => Date;
  readonly hash: HashFunction;
  /** Atraso entre etapas de progresso simuladas. */
  readonly progressDelayMs: number;
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Busca o manifesto de um repertório publicado (ou de uma playlist), valida e instala a cópia
 * de forma atômica.
 */
export async function runDownload(options: RunDownloadOptions): Promise<void> {
  const { api, store, eventId, dispatch, write, now, hash, progressDelayMs } = options;
  const kind = options.kind ?? 'event';
  dispatch({ type: 'start' });
  try {
    const { manifest, payloads } = await fetchPackage(api, kind, eventId);
    for (const progress of [0.35, 0.7]) {
      await wait(progressDelayMs);
      dispatch({ type: 'progress', progress });
    }
    const downloadedAt = now().toISOString();
    await write(() =>
      installAndReport({ store, manifest, payloads, hash, downloadedAt, dispatch }),
    );
  } catch (error) {
    if (!(await removedByServer(api, kind, eventId, error))) {
      dispatch({ type: 'failed', reason: 'network' });
      return;
    }
    // Revogado: a cópia some do aparelho, não só da tela (BR12).
    await write(async () => {
      try {
        await store.remove(eventId);
      } catch {
        // Descarta a referência em memória antes de informar a falha de armazenamento.
        dispatch({ type: 'failed', reason: 'access_revoked' });
        dispatch({ type: 'failed', reason: 'storage' });
        return;
      }
      dispatch({ type: 'failed', reason: 'access_revoked' });
    });
  }
}
