'use client';

import { isApiError, queryKeys, type ApiClient } from '@missa/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../../providers/data-provider';
import { describeError } from '../errors/api-error-message';

const LAST_ADMIN_MESSAGE = 'É preciso manter ao menos um administrador no ministério.';

function messageFor(error: unknown): string {
  if (isApiError(error) && error.message === 'last-admin') return LAST_ADMIN_MESSAGE;
  return describeError(error).message;
}

/** Dados do ministério e ações de gestão; o servidor confere a permissão de cada uma. */
export function useMinistryDetail(ministryId: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.ministry(ministryId),
    queryFn: () => api.ministries.get(ministryId),
  });
  const [failure, setFailure] = useState<string | null>(null);

  const run = async <T>(action: (client: ApiClient) => Promise<T>): Promise<T | null> => {
    setFailure(null);
    try {
      const result = await action(api);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.ministry(ministryId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ministries }),
      ]);
      return result;
    } catch (caught) {
      setFailure(messageFor(caught));
      return null;
    }
  };

  return { query, failure, run };
}

export type MinistryActions = ReturnType<typeof useMinistryDetail>['run'];
