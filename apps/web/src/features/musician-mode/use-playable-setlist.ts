'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import type { StoredRevision } from '@missa/sync';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../../providers/data-provider';
import { useDownloads } from '../downloads/downloads';

export type PlayableSetlist =
  | { readonly status: 'loading' }
  | { readonly status: 'not-published' }
  | { readonly status: 'error'; readonly error: unknown; readonly retry: () => void }
  | {
      readonly status: 'ready';
      readonly revision: StoredRevision;
      /** `local`: cópia baixada neste aparelho; `online`: lida do servidor. */
      readonly source: 'local' | 'online';
      readonly updateAvailable: boolean;
    };

/**
 * Prefere a cópia baixada (leitura estável e sem rede) e consulta o servidor
 * em paralelo apenas para avisar sobre revisão nova (RF21, RF22).
 */
export function usePlayableSetlist(eventId: string): PlayableSetlist {
  const api = useApi();
  const downloads = useDownloads();
  const state = downloads.stateOf(eventId);
  const downloadedRevision = state.status === 'not_downloaded' ? 0 : (state.current?.revision ?? 0);
  const local = useQuery({
    queryKey: ['local-revision', eventId, downloadedRevision],
    queryFn: () => downloads.readLocal(eventId),
    staleTime: 0,
  });
  const online = useQuery({
    queryKey: queryKeys.offlineManifest(eventId),
    queryFn: () => api.offline.manifest(eventId),
  });

  if (local.data) {
    return {
      status: 'ready',
      revision: local.data,
      source: 'local',
      updateAvailable: (online.data?.manifest.revision ?? 0) > local.data.manifest.revision,
    };
  }
  if (local.isPending || online.isPending) return { status: 'loading' };
  if (online.data) {
    return { status: 'ready', revision: online.data, source: 'online', updateAvailable: false };
  }
  if (isApiError(online.error) && online.error.kind === 'not_found') {
    return { status: 'not-published' };
  }
  return { status: 'error', error: online.error, retry: () => void online.refetch() };
}
