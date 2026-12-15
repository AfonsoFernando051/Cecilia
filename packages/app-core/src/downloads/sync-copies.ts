import type { OfflinePackageDto } from '@missa/api-client';
import {
  judgeCopy,
  type DownloadEvent,
  type DownloadFailure,
  type HashFunction,
  type OfflineStore,
  type StoredRevision,
} from '@missa/sync';
import type { CopyNotice } from './copy-notice';
import type { Exclusive } from './exclusive';
import { fetchPackage, removedByServer, type CopySource } from './fetch-package';
import { installAndReport } from './install-and-report';

export interface SyncCopiesOptions {
  /** A cópia de uma playlist é conferida pela rota das playlists (ADR-037). */
  readonly offline: CopySource['offline'];
  readonly playlists: CopySource['playlists'];
  readonly store: OfflineStore;
  readonly hash: HashFunction;
  readonly now: () => Date;
  readonly dispatchFor: (eventId: string) => (event: DownloadEvent) => void;
  /** Bloqueia a leitura mesmo quando a exclusão física precisa ser repetida. */
  readonly onEraseFailure?: (eventId: string, reason: Removal) => void;
  /** Avisa a pessoa de uma cópia apagada do aparelho (BR12). */
  readonly onRemoved: (notice: CopyNotice) => void;
  /** Eventos que não devem ser tocados agora, como um download em andamento. */
  readonly skip: (eventId: string) => boolean;
  /**
   * Serializa o que escreve no armazenamento com a remoção e a limpeza da conta: o que a pessoa
   * apagou enquanto o servidor respondia não volta.
   */
  readonly exclusive: Exclusive;
}

type Removal = Extract<DownloadFailure, 'access_revoked' | 'content_withdrawn'>;

/** A pessoa pode ter removido a cópia enquanto o servidor respondia: não a trazemos de volta. */
const isStillKept = async (store: OfflineStore, eventId: string) =>
  (await store.read(eventId)) !== null;

/** Apaga a cópia do aparelho e só então conta à tela. Se não conseguir, tenta na próxima vez. */
async function eraseCopy(
  options: SyncCopiesOptions,
  copy: StoredRevision,
  reason: Removal,
): Promise<void> {
  const { eventId, eventTitle, kind } = copy.manifest;
  if (!(await isStillKept(options.store, eventId))) return;
  try {
    await options.store.remove(eventId);
  } catch {
    options.onEraseFailure?.(eventId, reason);
    return;
  }
  options.dispatchFor(eventId)({ type: 'failed', reason });
  options.onRemoved({ eventId, eventTitle, reason, ...(kind === 'playlist' ? { kind } : {}) });
}

async function syncCopy(options: SyncCopiesOptions, copy: StoredRevision): Promise<void> {
  const { offline, playlists, exclusive } = options;
  const kind = copy.manifest.kind ?? 'event';
  let server;
  try {
    server = await fetchPackage({ offline, playlists }, kind, copy.manifest.eventId);
  } catch (error) {
    // Sem rede, erro do servidor ou sessão vencida não provam nada: a cópia fica (ADR-004).
    if (await removedByServer({ offline, playlists }, kind, copy.manifest.eventId, error)) {
      await exclusive(() => eraseCopy(options, copy, 'access_revoked'));
    }
    return;
  }
  await exclusive(() => apply(options, copy, server));
}

/** Age sobre o que o servidor respondeu, se a cópia ainda estiver no aparelho. */
async function apply(
  options: SyncCopiesOptions,
  copy: StoredRevision,
  server: OfflinePackageDto,
): Promise<void> {
  const { store, hash, now, dispatchFor } = options;
  const { eventId } = copy.manifest;
  if (!(await isStillKept(store, eventId))) return;
  const verdict = judgeCopy(copy.manifest, server.manifest);
  if (verdict === 'ahead') return;
  if (verdict === 'withdrawn') {
    await eraseCopy(options, copy, 'content_withdrawn');
    return;
  }
  // `current` também reinstala: a conferência bem-sucedida renova a validade (DEM-006).
  await installAndReport({
    store,
    manifest: server.manifest,
    payloads: server.payloads,
    hash,
    downloadedAt: now().toISOString(),
    dispatch: dispatchFor(eventId),
  });
}

/**
 * Confere com o servidor cada cópia da conta guardada no aparelho (RF22, BR12): instala a
 * revisão nova, renova a validade, apaga o que foi retirado ou revogado e, diante de qualquer
 * dúvida, preserva a última cópia válida. Nunca lança: sem rede, o app segue como estava.
 */
export async function syncCopies(options: SyncCopiesOptions): Promise<void> {
  let copies: readonly StoredRevision[];
  try {
    copies = await options.store.list();
  } catch {
    return;
  }
  for (const copy of copies) {
    if (options.skip(copy.manifest.eventId)) continue;
    try {
      await syncCopy(options, copy);
    } catch {
      // Uma cópia com problema inesperado não impede a conferência das outras.
    }
  }
}
