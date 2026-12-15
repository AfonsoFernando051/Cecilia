import { useClock, useMessages } from '../platform/services';
import { eventDateParts, formatEventDate } from './event-time';

/** `eventDateParts` com o relógio do app. */
export function useEventDateParts() {
  const t = useMessages();
  const clock = useClock();
  return (startsAt: string, timezone: string, endDate: string | null = null) =>
    eventDateParts(startsAt, timezone, clock(), t, endDate);
}

/** `formatEventDate` com o relógio do app, que decide se o ano precisa aparecer. */
export function useFormatEventDate() {
  const t = useMessages();
  const clock = useClock();
  return (startsAt: string, timezone: string, endDate: string | null = null) =>
    formatEventDate(startsAt, timezone, clock(), endDate, t);
}
