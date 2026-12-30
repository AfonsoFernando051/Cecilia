'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { invalidatesCopy, isValidAt, type OfflineKind, type StoredRevision } from '@missa/sync';

/**
 * O que o modo músico precisa de uma revisão: da cópia do aparelho, do servidor ou de um
 * repertório compartilhado (BR40), que não tem cópia nem prazo.
 */
export interface PlayableRevision {
  readonly manifest: Pick<
    StoredRevision['manifest'],
    'eventTitle' | 'revision' | 'items' | 'ownFunctions'
  >;
  readonly payloads: Readonly<Record<string, string>>;
}
import { useQuery } from '@tanstack/react-query';
import { isAccessRevoked } from '../downloads/access-revoked';
import { useDownloads } from '../downloads/downloads';
import { fetchPackage } from '../downloads/fetch-package';
import { useApi, useClock } from '../platform/services';

export type PlayableSetlist =
  | { readonly status: 'loading' }
  | { readonly status: 'not-published' }
  | { readonly status: 'error'; readonly error: unknown; readonly retry: () => void }
  /** A cópia baixada passou do prazo e não há rede para ler do servidor (BR12). */
  | {
      readonly status: 'expired';
      readonly validUntil: string;
      readonly retry: () => void;
    }
  | {
      readonly status: 'ready';
      readonly revision: PlayableRevision;
      /** `local`: cópia baixada neste aparelho; `online`: lida do servidor. */
      readonly source: 'local' | 'online';
      readonly updateAvailable: boolean;
      /** Há cópia neste aparelho, mas passou do prazo e não foi aberta. */
      readonly copyExpired: boolean;
    };

/**
 * Prefere a cópia baixada (leitura estável e sem rede) e consulta o servidor
 * em paralelo apenas para avisar sobre revisão nova (RF21, RF22). Uma cópia vencida não
 * abre: lê-se do servidor, e sem rede o acesso fica bloqueado até renovar (DEM-006, BR12).
 * `eventId` é o id do evento ou, com `kind` igual a `playlist`, o da playlist (ADR-037); nela,
 * `not-published` quer dizer que a playlist não existe para esta conta.
 * Com `wantedItem`, a chave da música escolhida (RF46), uma cópia que não a tem dá lugar ao
 * servidor, se ele responder com ela.
 */
export function usePlayableSetlist(
  eventId: string,
  kind: OfflineKind = 'event',
  wantedItem?: string,
): PlayableSetlist {
  const api = useApi();
  const clock = useClock();
  const downloads = useDownloads();
  const state = downloads.stateOf(eventId);
  const kept = state.status === 'not_downloaded' ? null : state.current;
  const local = useQuery({
    // Renovar a mesma revisão também troca a cópia (validade, às vezes as músicas): a chave a distingue.
    queryKey: [
      'local-revision',
      eventId,
      kept?.revision ?? 0,
      kept?.validUntil ?? '',
      kept?.downloadedAt ?? '',
    ],
    queryFn: () => downloads.readLocal(eventId),
    // Antes de ler o que o aparelho guardou, ainda não se sabe se há cópia.
    enabled: downloads.ready,
    staleTime: 0,
  });
  const invalidated =
    state.status === 'failed' &&
    (invalidatesCopy(state.reason) || (state.reason === 'storage' && !state.current));
  const packageKey =
    kind === 'playlist' ? queryKeys.offlinePlaylist(eventId) : queryKeys.offlineManifest(eventId);
  const online = useQuery({
    // Após a invalidação, só uma nova resposta pode autorizar a leitura.
    queryKey: invalidated ? [...packageKey, 'revalidate'] : packageKey,
    gcTime: 0,
    queryFn: () => fetchPackage(api, kind, eventId),
  });

  // Uma negativa explícita prevalece sobre a cópia e sobre dados anteriores da consulta.
  if (isAccessRevoked(online.error)) {
    return { status: 'error', error: online.error, retry: () => void online.refetch() };
  }
  // Uma nova tentativa sem rede não pode reabrir um arquivo cuja remoção falhou.
  const copy = kept ? local.data : null;
  const copyExpired = !!copy && !isValidAt(copy.manifest.validUntil, clock());
  const hasWanted = (revision: PlayableRevision) =>
    wantedItem === undefined ||
    revision.manifest.items.some(({ itemKey }) => itemKey === wantedItem);
  const copyLacksWanted = !!copy && !hasWanted(copy);
  if (copyLacksWanted && online.isPending) return { status: 'loading' };
  if (copy && !copyExpired && !(copyLacksWanted && online.data && hasWanted(online.data))) {
    return {
      status: 'ready',
      revision: copy,
      source: 'local',
      updateAvailable: (online.data?.manifest.revision ?? 0) > copy.manifest.revision,
      copyExpired: false,
    };
  }
  if (local.isPending || online.isPending) return { status: 'loading' };
  if (online.data) {
    return {
      status: 'ready',
      revision: online.data,
      source: 'online',
      // Há cópia, mas o servidor foi lido por ela não ter a música: oferece atualizá-la.
      updateAvailable: copyLacksWanted && !copyExpired,
      copyExpired,
    };
  }
  if (copy && !(isApiError(online.error) && online.error.kind === 'not_found')) {
    return {
      status: 'expired',
      validUntil: copy.manifest.validUntil,
      retry: () => void online.refetch(),
    };
  }
  if (isApiError(online.error) && online.error.kind === 'not_found') {
    return { status: 'not-published' };
  }
  return { status: 'error', error: online.error, retry: () => void online.refetch() };
}
