'use client';

import { queryKeys } from '@missa/api-client';
import { eventPhase, type MinistryEvent } from '@missa/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useApi, useClock } from '../platform/services';

/**
 * Encerrar o evento de um dia que já começou: sem término fixo, ele fica em andamento até a
 * equipe finalizar ou, sem isso, até a virada do dia (BR18). Quem pode finalizar é o mesmo que
 * gerencia eventos; a tela confere.
 */
export function useFinishEvent(event: MinistryEvent) {
  const api = useApi();
  const clock = useClock();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api.events.finish(event.id),
    onSuccess: (finished) => {
      queryClient.setQueryData(queryKeys.event(event.id), finished);
      void queryClient.invalidateQueries({ queryKey: queryKeys.events(event.ministryId) });
    },
  });
  return {
    canFinish: event.endDate === null && eventPhase(event, clock()) === 'in-progress',
    finish: () => mutation.mutateAsync().then(() => undefined),
    isPending: mutation.isPending,
    error: mutation.error,
  };
}
