'use client';

import type { EventType } from '@missa/domain';
import { useFormatEventDate } from '../events/use-format-event-date';
import { useMinistryEvents } from '../events/queries';
import { useIsOnline } from '../platform/use-is-online';

export function useSetlistReuseOptions(
  ministryId: string | undefined,
  eventId: string,
  eventType: EventType,
) {
  const online = useIsOnline();
  const query = useMinistryEvents(online ? ministryId : undefined);
  const formatDate = useFormatEventDate();
  const options = (query.data ?? [])
    .filter((event) => event.id !== eventId && event.type === eventType)
    .sort((a, b) => b.startsAt.localeCompare(a.startsAt))
    .map((event) => ({
      id: event.id,
      label: `${event.title} · ${formatDate(event.startsAt, event.timezone, event.endDate)}`,
    }));
  return { online, query, options };
}
