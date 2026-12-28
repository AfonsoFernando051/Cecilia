import { eventPhase } from './period';
import type { MinistryEvent } from './types';

/** Por que não dá para convidar alguém a tocar no evento, nem aceitar o convite (BR62). */
export type GuestInvitationRefusal = 'event-cancelled' | 'event-over';

/** O convite vale até o evento ser finalizado, terminar ou ser cancelado. */
export function guestInvitationRefusal(
  event: Parameters<typeof eventPhase>[0] & Pick<MinistryEvent, 'status'>,
  now: Date,
): GuestInvitationRefusal | null {
  if (event.status === 'cancelled') return 'event-cancelled';
  return eventPhase(event, now) === 'past' ? 'event-over' : null;
}
