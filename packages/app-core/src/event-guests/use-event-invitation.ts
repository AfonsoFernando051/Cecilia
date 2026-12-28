'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi, useMessages } from '../platform/services';
import { describeInvitationRefusal } from './describe-refusal';

/**
 * O convite que um link abre: mostra o evento, com ou sem conta, e só entra nele quando a pessoa
 * aceita (BR62). `code` nulo é um link incompleto.
 */
export function useEventInvitation(
  code: string | null,
  onAccepted: (event: MinistryEvent) => void,
) {
  const api = useApi();
  const t = useMessages();
  const queryClient = useQueryClient();
  const preview = useQuery({
    queryKey: queryKeys.eventInvitation(code ?? ''),
    queryFn: () => api.guests.preview(code ?? ''),
    enabled: code !== null,
    // Uma recusa não muda ao insistir.
    retry: (failures, error) =>
      !(isApiError(error) && ['not_found', 'conflict'].includes(error.kind)) && failures < 2,
  });
  const acceptance = useMutation({
    mutationFn: () => api.guests.accept(code ?? ''),
    onSuccess: async (event) => {
      // Um acesso negado de antes de aceitar não pode ficar na tela do evento.
      queryClient.removeQueries({ queryKey: queryKeys.event(event.id) });
      queryClient.removeQueries({ queryKey: queryKeys.setlist(event.seriesId ?? event.id) });
      await queryClient.invalidateQueries({ queryKey: queryKeys.guestEvents });
      onAccepted(event);
    },
  });
  const error = acceptance.error ?? preview.error;
  return {
    preview: preview.data ?? null,
    loading: code !== null && preview.isPending,
    accepting: acceptance.isPending,
    error: code === null ? t.eventInvite.invalidLink : error && describeInvitationRefusal(error, t),
    accept: () => {
      if (!acceptance.isPending) acceptance.mutate();
    },
    retry: () => void preview.refetch(),
  };
}
