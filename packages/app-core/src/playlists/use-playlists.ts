'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

/** As playlists da conta (BR31); a chave não leva o ID da conta porque o cache sai com ela. */
export function usePlaylists() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.playlists,
    queryFn: () => api.playlists.list(),
  });
}

/** Uma playlist; com ID vazio não busca nada (tela que só às vezes tem uma playlist). */
export function usePlaylist(playlistId: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.playlist(playlistId),
    queryFn: () => api.playlists.get(playlistId),
    enabled: playlistId !== '',
  });
}
