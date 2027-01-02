import type { MinistryEvent } from '@missa/domain';
import { useMinistryEvents } from '../events/queries';
import { useGuestEvents } from './use-guest-events';

/**
 * Os eventos do ministério em uso e aqueles em que a pessoa toca como convidada, de qualquer
 * ministério (BR62), por ordem de início. Cada evento aparece uma vez.
 */
export function useEventsToPlay(ministryId: string) {
  const ministryEvents = useMinistryEvents(ministryId).data ?? [];
  const guest = useGuestEvents();
  const own = new Set(ministryEvents.map(({ id }) => id));
  const events: readonly MinistryEvent[] = [
    ...ministryEvents,
    ...guest.events.filter(({ id }) => !own.has(id)),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return { ministryEvents, events, hostOf: guest.hostOf };
}
