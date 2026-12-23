import {
  installRevision,
  type DownloadEvent,
  type HashFunction,
  type OfflineManifest,
  type OfflineStore,
  type Payloads,
} from '@missa/sync';
import { payloadBytes } from './payload-size';

export interface InstallAndReportOptions {
  readonly store: OfflineStore;
  readonly manifest: OfflineManifest;
  readonly payloads: Payloads;
  readonly hash: HashFunction;
  readonly downloadedAt: string;
  readonly dispatch: (event: DownloadEvent) => void;
}

/**
 * Instala o pacote de forma atômica e conta à tela o resultado. Se falhar, a cópia anterior
 * continua como estava (ADR-004).
 */
export async function installAndReport(options: InstallAndReportOptions): Promise<void> {
  const { store, manifest, payloads, hash, downloadedAt, dispatch } = options;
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
      ...(manifest.kind ? { kind: manifest.kind } : {}),
    },
  });
}
