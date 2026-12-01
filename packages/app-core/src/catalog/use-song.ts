'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

export function useSong(songId: string, { staleTime }: { staleTime?: number } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.song(songId),
    queryFn: () => api.songs.get(songId),
    ...(staleTime === undefined ? {} : { staleTime }),
  });
}
