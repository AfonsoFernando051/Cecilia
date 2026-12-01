'use client';

import { queryKeys } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useClock } from '../../providers/clock';
import { useApi } from '../../providers/data-provider';

/** Eventos do ministério ativo; a chave inclui o ID, isolando os dados (RF02). */
export function useMinistryEvents(ministryId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.events(ministryId ?? ''),
    queryFn: () => api.events.list(ministryId ?? ''),
    enabled: ministryId !== undefined,
  });
}

export function useEvent(eventId: string) {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.event(eventId), queryFn: () => api.events.get(eventId) });
}

export function useLiturgicalDay(date: string | null) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.liturgyDay(date ?? ''),
    queryFn: () => api.liturgy.day(date ?? ''),
    enabled: date !== null,
  });
}

/** Eventos de agora em diante, em ordem; inclui cancelados para que sejam vistos. */
export function useUpcomingEvents(events: readonly MinistryEvent[] | undefined) {
  const now = useClock()().toISOString();
  return (events ?? []).filter((event) => event.startsAt >= now);
}
