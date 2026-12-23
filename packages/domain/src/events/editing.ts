import type { MinistryEvent } from './types';

/** Cancelamento é explícito e definitivo (BR10): evento cancelado não muda mais. */
export function isEventEditable(event: Pick<MinistryEvent, 'status'>): boolean {
  return event.status === 'scheduled';
}
