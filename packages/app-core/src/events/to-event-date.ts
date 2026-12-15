import type { EventDateInput } from '@missa/api-client';
import type { MinistryEvent } from '@missa/domain';
import type { EventDateValues } from './event-draft';
import { toUtcIso } from './event-time';

/** A data preenchida, no formato da API; `null` enquanto faltar dia ou horário. */
export function toEventDate(
  { date, time, endDate, endTime }: EventDateValues,
  { type, timezone }: Pick<MinistryEvent, 'type' | 'timezone'>,
): EventDateInput | null {
  const startsAt = toUtcIso(date, time, timezone);
  if (!startsAt) return null;
  // Um término digitado antes de trocar o tipo não vai junto.
  return type === 'retreat'
    ? { startsAt, endDate, endTime }
    : { startsAt, endDate: null, endTime: null };
}
