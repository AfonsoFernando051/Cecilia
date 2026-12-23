'use client';

import { groupBySeries, seriesIdOf, type EventType } from '@missa/domain';
import { useFormatEventDate } from '../events/use-format-event-date';
import { useMinistryEvents } from '../events/queries';
import { useIsOnline } from '../platform/use-is-online';

/**
 * Os outros eventos do mesmo tipo, para copiar o repertório (RF29). O evento de várias datas
 * aparece uma vez, pela última, porque o repertório delas é um só (BR39).
 */
export function useSetlistReuseOptions(
  ministryId: string | undefined,
  setlistId: string,
  eventType: EventType,
) {
  const online = useIsOnline();
  const query = useMinistryEvents(online ? ministryId : undefined);
  const formatDate = useFormatEventDate();
  const others = (query.data ?? [])
    .filter((event) => seriesIdOf(event) !== setlistId && event.type === eventType)
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt));
  const options = groupBySeries(others)
    .flatMap(([latest]) => latest ?? [])
    .map((event) => ({
      id: event.id,
      label: `${event.title} · ${formatDate(event.startsAt, event.timezone, event.endDate)}`,
    }));
  return { online, query, options };
}
