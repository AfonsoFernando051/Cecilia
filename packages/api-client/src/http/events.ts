import { EVENT_TYPES, type MinistryEvent } from '@missa/domain';
import type { EventsApi, LocationSuggestion, UpdateEventInput } from '../ports';
import { requester, type Send } from './http';
import { integer, listOf, nullable, oneOf, record, text } from './responses';

function parseEvent(value: unknown): MinistryEvent {
  const event = record(value);
  return {
    id: text(event.id),
    ministryId: text(event.ministryId),
    ...(event.createdBy === undefined || event.createdBy === null
      ? {}
      : { createdBy: text(event.createdBy) }),
    type: oneOf(EVENT_TYPES, event.type),
    title: text(event.title),
    startsAt: text(event.startsAt),
    endDate: nullable(text)(event.endDate),
    endTime: nullable(text)(event.endTime),
    timezone: text(event.timezone),
    location: text(event.location),
    status: oneOf(['scheduled', 'cancelled'], event.status),
    // Servidores anteriores ao campo não o enviam.
    ...(event.finishedAt === undefined ? {} : { finishedAt: nullable(text)(event.finishedAt) }),
    version: integer(event.version),
  };
}

function parsePlace(value: unknown): LocationSuggestion {
  const { id, name } = record(value);
  return { id: text(id), name: text(name) };
}

/** A API recusa campos desconhecidos. */
const editable = (input: UpdateEventInput) => ({
  title: input.title,
  startsAt: input.startsAt,
  endDate: input.endDate,
  endTime: input.endTime,
  timezone: input.timezone,
  location: input.location,
});

const segment = encodeURIComponent;
const eventPath = (eventId: string) => `/events/${segment(eventId)}`;

export function createHttpEventsApi(send: Send): EventsApi {
  const ask = requester(send);
  return {
    suggestLocations: (ministryId, search) =>
      ask(
        `/ministries/${segment(ministryId)}/locations?search=${segment(search)}`,
        listOf(parsePlace),
      ),
    list: (ministryId) => ask(`/ministries/${segment(ministryId)}/events`, listOf(parseEvent)),
    get: (eventId) => ask(eventPath(eventId), parseEvent),
    create: ({ ministryId, type, ...input }) =>
      ask(
        `/ministries/${segment(ministryId)}/events`,
        parseEvent,
        { method: 'POST', body: { type, ...editable(input) } },
        201,
      ),
    update: (eventId, input, expectedVersion) =>
      ask(eventPath(eventId), parseEvent, {
        method: 'PATCH',
        body: editable(input),
        headers: { 'if-match': `"${expectedVersion}"` },
      }),
    transfer: (eventId, ministryId, expectedVersion) =>
      ask(`${eventPath(eventId)}/transfer`, parseEvent, {
        method: 'POST',
        body: { ministryId },
        headers: { 'if-match': `"${expectedVersion}"` },
      }),
    finish: (eventId) => ask(`${eventPath(eventId)}/finish`, parseEvent, { method: 'POST' }),
    cancel: (eventId) => ask(`${eventPath(eventId)}/cancel`, parseEvent, { method: 'POST' }),
  };
}
