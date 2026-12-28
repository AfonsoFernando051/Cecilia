import { normalizeSearchText } from '../catalog/search';
import { eventPhase } from '../events/period';
import type { MinistryEvent } from '../events/types';
import { fail, ok, type Result } from '../shared/result';

/** As funções oferecidas na escala, na ordem em que aparecem; o ministério pode criar outras. */
export const ROSTER_FUNCTIONS = [
  'voice',
  'backing-vocals',
  'psalmist',
  'guitar',
  'electric-guitar',
  'bass',
  'keyboard',
  'drums',
  'percussion',
  'violin',
  'flute',
  'sound',
  'projection',
] as const;

export type RosterFunction = (typeof ROSTER_FUNCTIONS)[number];

/** Quantas funções uma pessoa pode ter no mesmo evento, contando as criadas. */
export const ROSTER_FUNCTIONS_MAX = 8;
export const ROSTER_FUNCTION_NAME_MAX = 40;
export const ROSTER_REASON_MAX = 200;
/** O motivo pode falar da vida da pessoa: some este tempo depois do evento (BR59). */
export const ROSTER_REASON_KEPT_DAYS = 30;

export const ROSTER_ANSWERS = ['pending', 'going', 'not_going'] as const;
export type RosterAnswer = (typeof ROSTER_ANSWERS)[number];

export interface RosterFunctions {
  readonly functions: readonly RosterFunction[];
  /** Nomes criados pelo ministério, como foram escritos. */
  readonly customFunctions: readonly string[];
}

/** Uma pessoa na escala de um evento (BR59). */
export interface RosterEntry extends RosterFunctions {
  readonly userId: string;
  readonly displayName: string;
  readonly answer: RosterAnswer;
  /** Só chega a quem monta a escala e à própria pessoa; `null` para os demais e sem motivo. */
  readonly reason: string | null;
}

export type RosterFunctionsError = 'roster-function-required' | 'too-many-roster-functions';

/** Sem repetição e na ordem da lista; os nomes criados, sem espaços sobrando. */
export function cleanRosterFunctions(
  input: RosterFunctions,
): Result<RosterFunctions, RosterFunctionsError> {
  const functions = ROSTER_FUNCTIONS.filter((name) => input.functions.includes(name));
  const custom = new Map<string, string>();
  for (const written of input.customFunctions) {
    const name = written.trim().replace(/\s+/g, ' ');
    const key = normalizeSearchText(name);
    if (name && !custom.has(key)) custom.set(key, name);
  }
  const customFunctions = [...custom.values()];
  const total = functions.length + customFunctions.length;
  if (total === 0) return fail('roster-function-required');
  if (total > ROSTER_FUNCTIONS_MAX) return fail('too-many-roster-functions');
  return ok({ functions, customFunctions });
}

type RosterEvent = Parameters<typeof eventPhase>[0] & Pick<MinistryEvent, 'status'>;

/** A resposta vale e pode mudar até o evento começar (BR59). */
export function checkRosterAnswer(
  event: Pick<MinistryEvent, 'status' | 'startsAt'>,
  now: Date,
): 'event-cancelled' | 'event-started' | null {
  if (event.status === 'cancelled') return 'event-cancelled';
  return now.getTime() < Date.parse(event.startsAt) ? null : 'event-started';
}

type EventPeriod = Pick<MinistryEvent, 'startsAt' | 'endDate' | 'endTime'>;

/**
 * Quem respondeu falava de outro dia ou horário: a resposta deixa de valer (BR59). Corrigir a data
 * de um evento que já começou não pergunta nada a ninguém.
 */
export function rosterAnswersExpire(before: EventPeriod, after: EventPeriod, now: Date): boolean {
  const start = Date.parse(after.startsAt);
  const moved =
    start !== Date.parse(before.startsAt) ||
    after.endDate !== before.endDate ||
    after.endTime !== before.endTime;
  return moved && start > now.getTime();
}

/** Quem monta a escala pode trocar alguém até o fim do evento, para uma falta de última hora. */
export function checkRosterChange(
  event: RosterEvent,
  now: Date,
): 'event-cancelled' | 'event-over' | null {
  if (event.status === 'cancelled') return 'event-cancelled';
  return eventPhase(event, now) === 'past' ? 'event-over' : null;
}
