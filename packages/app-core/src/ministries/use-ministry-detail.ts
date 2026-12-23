'use client';

import type { Messages } from '@missa/i18n';
import { isApiError, queryKeys, type ApiClient } from '@missa/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';
import { describeError } from '../errors/describe-error';
import { withShownName } from './shown-name';

function messageFor(error: unknown, t: Messages): string {
  if (isApiError(error) && error.message === 'last-admin') return t.ministries.lastAdmin;
  return describeError(error, t).message;
}

/** Dados do ministério e ações de gestão; o servidor confere a permissão de cada uma. */
export function useMinistryDetail(ministryId: string) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.ministry(ministryId),
    queryFn: () => api.ministries.get(ministryId),
    select: (detail) => ({ ...detail, ministry: withShownName(detail.ministry, t) }),
  });
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async <T>(
    action: (client: ApiClient) => Promise<T>,
    success?: string,
  ): Promise<T | null> => {
    setFailure(null);
    setNotice(null);
    try {
      const result = await action(api);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.ministry(ministryId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.ministries }),
      ]);
      if (success) setNotice(success);
      return result;
    } catch (caught) {
      setFailure(messageFor(caught, t));
      return null;
    }
  };

  return { query, failure, notice, run };
}

export type MinistryActions = ReturnType<typeof useMinistryDetail>['run'];
