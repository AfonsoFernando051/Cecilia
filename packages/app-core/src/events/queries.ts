'use client';

import { queryKeys } from '@missa/api-client';
import {
  eventPhase,
  isWithinComputedCalendar,
  type EventPhase,
  type MinistryEvent,
} from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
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

const PHASE_REFRESH_MS = 30_000;

/** O relógio da plataforma, relido de tempos em tempos para a tela aberta acompanhar a hora. */
function useTickingNow(): Date {
  const clock = useClock();
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((tick) => tick + 1), PHASE_REFRESH_MS);
    return () => clearInterval(timer);
  }, []);
  return clock();
}

/**
 * Em andamento, por vir e passados, mantendo a ordem recebida. Os cancelados nunca estão em
 * andamento, mas aparecem nas outras listas para que sejam vistos.
 */
export function useEventsByPhase(events: readonly MinistryEvent[] | undefined) {
  const now = useTickingNow();
  const inPhase = (phase: EventPhase) =>
    (events ?? []).filter((event) => eventPhase(event, now) === phase);
  return {
    inProgress: inPhase('in-progress'),
    upcoming: inPhase('upcoming'),
    past: inPhase('past'),
  };
}
