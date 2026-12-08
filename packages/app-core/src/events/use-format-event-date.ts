import { useClock, useMessages } from '../platform/services';
import { formatEventDate } from './event-time';

/** `formatEventDate` com o relógio do app, que decide se o ano precisa aparecer. */
export function useFormatEventDate() {
  const t = useMessages();
  const clock = useClock();
  return (startsAt: string, timezone: string, endDate: string | null = null) =>
    formatEventDate(startsAt, timezone, clock(), endDate, t);
}
