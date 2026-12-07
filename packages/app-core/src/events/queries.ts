'use client';

import { queryKeys } from '@missa/api-client';
import { isEventUpcoming, isWithinComputedCalendar, type MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useApi, useClock } from '../platform/services';

/** Eventos do ministério ativo; a chave inclui o ID, isolando os dados (RF02). */
export function useMinistryEvents(ministryId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.events(ministryId ?? ''),
    queryFn: () => api.events.list(ministryId ?? ''),
    enabled: ministryId !== undefined,
  });
}

export function useEvent(eventId: string, { staleTime }: { staleTime?: number } = {}) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.event(eventId),
    queryFn: () => api.events.get(eventId),
    ...(staleTime === undefined ? {} : { staleTime }),
  });
}

export function useLiturgicalDay(date: string | null) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.liturgyDay(date ?? ''),
    // Fora dos anos calculados não há dia a pedir; a tela diz que não há dados.
    queryFn: async () =>
      isWithinComputedCalendar(date ?? '') ? api.liturgy.day(date ?? '') : null,
    enabled: date !== null,
  });
}

/** Eventos de agora em diante, em ordem; inclui cancelados para que sejam vistos. */
export function useUpcomingEvents(events: readonly MinistryEvent[] | undefined) {
  const now = useClock()();
  return (events ?? []).filter((event) => isEventUpcoming(event, now));
}
