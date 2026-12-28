import { ROSTER_ANSWERS, ROSTER_FUNCTIONS, type RosterEntry } from '@missa/domain';
import type { Roster, RosterInvitation, RostersApi } from '../ports';
import { parseEvent } from './events';
import { requester, type Send } from './http';
import { listOf, nullable, oneOf, record, text } from './responses';

/** Uma função que este app ainda não conhece fica de fora, em vez de esconder a escala inteira. */
function parseFunctions({ functions, customFunctions }: Record<string, unknown>) {
  const names = listOf(text)(functions);
  return {
    functions: ROSTER_FUNCTIONS.filter((name) => names.includes(name)),
    customFunctions: listOf(text)(customFunctions),
  };
}

function parseEntry(value: unknown): RosterEntry {
  const entry = record(value);
  return {
    userId: text(entry.userId),
    displayName: text(entry.displayName),
    ...parseFunctions(entry),
    answer: oneOf(ROSTER_ANSWERS, entry.answer),
    reason: nullable(text)(entry.reason),
  };
}

function parseRoster(value: unknown): Roster {
  const { entries, usedFunctions } = record(value);
  return { entries: listOf(parseEntry)(entries), usedFunctions: listOf(text)(usedFunctions) };
}

function parseInvitation(value: unknown): RosterInvitation {
  const invitation = record(value);
  return { event: parseEvent(invitation.event), ...parseFunctions(invitation) };
}

/** A escala de músicos no modo real (BR59, ADR-054). */
export function createHttpRostersApi(send: Send): RostersApi {
  const ask = requester(send);
  const event = (eventId: string) => `/events/${encodeURIComponent(eventId)}`;
  const person = (eventId: string, userId: string) =>
    `${event(eventId)}/roster/${encodeURIComponent(userId)}`;
  return {
    get: (eventId) => ask(`${event(eventId)}/roster`, parseRoster),
    assign: (eventId, userId, { functions, customFunctions }) =>
      ask(person(eventId, userId), parseRoster, {
        method: 'PUT',
        body: { functions, customFunctions },
      }),
    remove: (eventId, userId) => ask(person(eventId, userId), parseRoster, { method: 'DELETE' }),
    answer: (eventId, reply) =>
      ask(`${event(eventId)}/roster-answer`, parseRoster, { method: 'PUT', body: reply }),
    pending: () => ask('/me/roster-invitations', listOf(parseInvitation)),
  };
}
