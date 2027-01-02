import { eventPhase } from './period';
import type { MinistryEvent } from './types';

export type RehearsalConversionRefusal =
  'not-a-rehearsal' | 'rehearsal-repeats' | 'rehearsal-has-dates' | 'rehearsal-started';

/**
 * Por que o ensaio não pode virar o evento que ele prepara (BR77). Mudar o tipo de uma data mudaria
 * o de todas, e o do ensaio que já começou reescreveria o histórico: nesses casos se cria outro
 * evento a partir dele. `dateCount` conta também as datas canceladas.
 */
export function checkRehearsalConversion(
  event: MinistryEvent,
  dateCount: number,
  now: Date,
): RehearsalConversionRefusal | null {
  if (event.type !== 'rehearsal') return 'not-a-rehearsal';
  if (event.recurrenceId) return 'rehearsal-repeats';
  if (dateCount > 1) return 'rehearsal-has-dates';
  return eventPhase(event, now) === 'upcoming' ? null : 'rehearsal-started';
}
