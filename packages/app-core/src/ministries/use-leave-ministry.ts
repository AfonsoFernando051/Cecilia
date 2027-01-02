'use client';

import type { Messages } from '@missa/i18n';
import { isApiError, queryKeys } from '@missa/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { describeError } from '../errors/describe-error';
import { useApi, useMessages } from '../platform/services';
import { useSelectMinistry } from './active-ministry';

function messageFor(error: unknown, t: Messages): string {
  if (isApiError(error) && error.message === 'last-admin') return t.ministries.leaveLastAdmin;
  return describeError(error, t).message;
}

/**
 * A pessoa sai do ministério por conta própria (BR87) e volta ao "Meu espaço". As cópias baixadas
 * saem do aparelho na conferência seguinte com o servidor, como em toda perda de acesso (BR12).
 */
export function useLeaveMinistry(ministryId: string, onLeft: () => void) {
  const api = useApi();
  const t = useMessages();
  const queryClient = useQueryClient();
  const select = useSelectMinistry();
  const asking = useRef(false);

  const { mutate, isPending, error } = useMutation({
    mutationFn: () => api.ministries.leave(ministryId),
    onSuccess: async () => {
      // Uma leitura pedida antes de sair, e ainda a caminho, traria o ministério de volta.
      await queryClient.cancelQueries({ queryKey: queryKeys.ministries });
      select(null);
      onLeft();
      await Promise.all([
        // Só a lista: o detalhe deste ministério agora é recusado a quem saiu.
        queryClient.invalidateQueries({ queryKey: queryKeys.ministries, exact: true }),
        queryClient.invalidateQueries({ queryKey: queryKeys.rosterInvitations }),
        queryClient.invalidateQueries({ queryKey: queryKeys.guestEvents }),
      ]);
    },
    onSettled: () => {
      asking.current = false;
    },
  });

  const leave = () => {
    if (asking.current) return;
    asking.current = true;
    mutate();
  };

  return { leave, pending: isPending, error: error ? messageFor(error, t) : null };
}
