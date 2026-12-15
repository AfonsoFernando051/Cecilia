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

/** Os repertórios publicados do ministério, um por evento, para baixar (RF20). */
export function usePublishedSetlists(ministryId: string) {
  const api = useApi();
  const now = useClock()();
  const events = useMinistryEvents(ministryId);
  const series = groupBySeries((events.data ?? []).filter(isEventEditable)).flatMap((dates) => {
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
  return {
    setlists,
    events,
    isPending: events.isPending || queries.some((query) => query.isPending),
  };
}
