'use client';

import { isApiError, queryKeys, type SongDetail } from '@missa/api-client';
import { useQueries } from '@tanstack/react-query';
import { useApi } from '../../providers/data-provider';

export type SongLookup =
  | { readonly status: 'loading' }
  | { readonly status: 'ready'; readonly detail: SongDetail }
  /** Retirada ou inacessível: o item permanece, mas o conteúdo não (BR12, RF09). */
  | { readonly status: 'unavailable' };

/** Detalhes das músicas referenciadas por um repertório. */
export function useSongDetails(songIds: readonly string[]): (songId: string) => SongLookup {
  const api = useApi();
  const unique = [...new Set(songIds)];
  const queries = useQueries({
    queries: unique.map((songId) => ({
      queryKey: queryKeys.song(songId),
      queryFn: () => api.songs.get(songId),
    })),
  });
  const byId = new Map<string, SongLookup>(
    unique.map((songId, index) => {
      const query = queries[index];
      if (query?.data) {
        const removed = query.data.song.status === 'removed';
        return [
          songId,
          removed ? { status: 'unavailable' } : { status: 'ready', detail: query.data },
        ];
      }
      const gone = query?.isError && isApiError(query.error) && query.error.kind === 'not_found';
      return [songId, gone ? { status: 'unavailable' } : { status: 'loading' }];
    }),
  );
  return (songId) => byId.get(songId) ?? { status: 'loading' };
}
