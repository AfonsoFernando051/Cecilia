'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

/**
 * O repertório que um link abre (BR39). Sem código, nada é pedido; um link que não abre não
 * é tentado de novo.
 */
export function useSharedSetlist(code: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.sharedSetlist(code),
    queryFn: () => api.sharing.open(code),
    enabled: code.length > 0,
    retry: (failures, error) => !isNotOpening(error) && failures < 2,
  });
}

/** Desativado, de evento cancelado ou que mudou de ministério: o servidor não distingue. */
export const isNotOpening = (error: unknown) => isApiError(error) && error.kind === 'not_found';
