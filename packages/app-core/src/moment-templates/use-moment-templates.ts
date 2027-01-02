'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

/** Os templates de momentos da conta (BR73); o cache sai com ela. */
export function useMomentTemplates({ enabled = true }: { enabled?: boolean } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.momentTemplates,
    queryFn: () => api.momentTemplates.list(),
    enabled,
  });
}

/** Os aprovados pela moderação, para todos (BR78). */
export function usePublicMomentTemplates({ enabled = true }: { enabled?: boolean } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.publicMomentTemplates,
    queryFn: () => api.momentTemplates.listPublic(),
    enabled,
  });
}
