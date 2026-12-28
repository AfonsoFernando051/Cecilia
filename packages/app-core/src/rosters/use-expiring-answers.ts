'use client';

import { queryKeys } from '@missa/api-client';
import { rosterAnswersExpire, type MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import type { EventFormValues } from '../events/event-draft';
import { toEventDate } from '../events/to-event-date';
import { useApi, useClock } from '../platform/services';
import { useSession } from '../session/session';

/**
 * Na edição: a data preenchida desfaz as respostas de alguém da escala (BR59). `event` é nulo no
 * evento novo. A escala só é lida quando a data muda.
 */
export function useExpiringAnswers(
  event: MinistryEvent | null,
  values: Pick<EventFormValues, 'date' | 'time' | 'endDate' | 'endTime' | 'timezone'>,
): boolean {
  const api = useApi();
  const now = useClock()();
  const { user } = useSession();
  const date = event && toEventDate(values, { type: event.type, timezone: values.timezone });
  const expire = event !== null && date !== null && rosterAnswersExpire(event, date, now);
  const eventId = event?.id ?? '';
  const roster = useQuery({
    queryKey: queryKeys.roster(eventId),
    queryFn: () => api.rosters.get(eventId),
    enabled: expire,
  });
  return expire && (roster.data?.entries ?? []).some(({ userId }) => userId !== user?.id);
}
