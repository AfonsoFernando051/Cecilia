'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../platform/services';

/**
 * Links do repertório publicado de um evento (BR40). O código de um link novo só existe nesta
 * tela, como o do convite: o servidor guarda o hash dele e não o mostra de novo.
 */
export function useSetlistShare(eventId: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.setlistShare(eventId),
    queryFn: () => api.sharing.status(eventId),
  });
  const [code, setCode] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const run = async (action: () => Promise<string | null>) => {
    setPending(true);
    setFailure(null);
    try {
      setCode(await action());
    } catch (caught) {
      setFailure(caught);
    } finally {
      setPending(false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.setlistShare(eventId) });
    }
  };

  return {
    query,
    status: query.data,
    code,
    failure,
    pending,
    create: () => run(async () => (await api.sharing.create(eventId)).code),
    stop: () =>
      run(async () => {
        await api.sharing.stop(eventId);
        return null;
      }),
  };
}
