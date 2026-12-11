'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import type { Messages } from '@missa/i18n';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { describeError } from '../errors/describe-error';
import { useApi, useMessages } from '../platform/services';

const POLL_MS = 5_000;

function describeFailure(error: unknown, t: Messages): string {
  if (!isApiError(error)) return t.errors.generic.message;
  if (error.message === 'link-fill-unavailable') return t.linkFill.unavailable;
  // As mensagens comuns falam de ministério e de repertórios baixados; aqui não cabem.
  if (error.kind === 'forbidden') return t.linkFill.restrictedMessage;
  if (error.kind === 'network') return t.errors.offlineWithoutDownloads;
  return describeError(error, t).message;
}

/**
 * Pedido e andamento do preenchimento de links da Biblioteca (BR25), igual na web e no app.
 * Enquanto há um pedido aberto, relê o andamento; sem pedido aberto, não consulta à toa.
 */
export function useLinkFill({ pollMs = POLL_MS }: { pollMs?: number } = {}) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const status = useQuery({
    queryKey: queryKeys.linkFill,
    queryFn: () => api.admin.linkFillStatus(),
    // O andamento muda no servidor, sem o cliente saber.
    staleTime: 0,
    refetchInterval: (query) => (query.state.data?.request?.state === 'open' ? pollMs : false),
  });

  const running = status.data?.request?.state === 'open';
  const anyAvailable = status.data
    ? status.data.available.youtube || status.data.available.spotify
    : false;

  const request = async (): Promise<boolean> => {
    setPending(true);
    setNotice(null);
    setFailure(null);
    try {
      queryClient.setQueryData(queryKeys.linkFill, await api.admin.requestLinkFill());
      setNotice(t.linkFill.requested);
      return true;
    } catch (error) {
      setFailure(describeFailure(error, t));
      return false;
    } finally {
      setPending(false);
    }
  };

  return {
    status,
    running,
    anyAvailable,
    canRequest: anyAvailable && !running && !pending,
    request,
    pending,
    notice,
    failure,
  };
}

export type LinkFillController = ReturnType<typeof useLinkFill>;
