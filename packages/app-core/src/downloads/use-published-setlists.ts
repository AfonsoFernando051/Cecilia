'use client';

import { queryKeys } from '@missa/api-client';
import {
  groupBySeries,
  isEventEditable,
  relevantDate,
  seriesIdOf,
  type MinistryEvent,
} from '@missa/domain';
import { useQueries } from '@tanstack/react-query';
import { useGuestEvents } from '../event-guests/use-guest-events';
import { useMinistryEvents } from '../events/queries';
import { useApi, useClock } from '../platform/services';

export interface PublishedSetlist {
  /** O id do repertório e da cópia no aparelho, os mesmos em todas as datas do evento (BR39). */
  readonly setlistId: string;
  /** A data que interessa agora: a que acontece, a próxima ou a última. */
  readonly event: MinistryEvent;
  /** Quantas datas o evento tem além dela. */
  readonly otherDates: number;
  readonly revision: number;
}

/** O repertório publicado de cada evento da lista, um por evento, mesmo com várias datas. */
function usePublicationsOf(events: readonly MinistryEvent[]) {
  const api = useApi();
  const now = useClock()();
  const series = groupBySeries(events.filter(isEventEditable)).flatMap((dates) => {
    const event = relevantDate(dates, now);
    return event ? [{ setlistId: seriesIdOf(event), event, otherDates: dates.length - 1 }] : [];
  });
  const queries = useQueries({
    queries: series.map(({ setlistId }) => ({
      queryKey: queryKeys.setlist(setlistId),
      queryFn: () => api.setlists.get(setlistId),
    })),
  });
  const setlists = series.flatMap((entry, index): PublishedSetlist[] => {
    const revision = queries[index]?.data?.published;
    return revision ? [{ ...entry, revision: revision.number }] : [];
  });
  return { setlists, isPending: queries.some((query) => query.isPending) };
}

/** Os repertórios publicados do ministério, um por evento, para baixar (RF20). */
export function usePublishedSetlists(ministryId: string) {
  const events = useMinistryEvents(ministryId);
  const { setlists, isPending } = usePublicationsOf(events.data ?? []);
  return { setlists, events, isPending: events.isPending || isPending };
}

/** Os repertórios publicados dos eventos em que a pessoa toca como convidada (BR62). */
export function useGuestSetlists() {
  const guest = useGuestEvents();
  const { setlists, isPending } = usePublicationsOf(guest.events);
  return { setlists, isPending: guest.isLoading || isPending };
}
