import { EVENT_TYPES, type MinistryEvent } from '@missa/domain';
import type { EventDateInput, EventsApi, LocationSuggestion, UpdateEventInput } from '../ports';
import { requester, type Send } from './http';
import { integer, listOf, nullable, oneOf, record, text } from './responses';

export function parseEvent(value: unknown): MinistryEvent {
  const event = record(value);
  return {
    id: text(event.id),
    ministryId: text(event.ministryId),
    // Servidores anteriores às várias datas não o enviam.
    ...(event.seriesId === undefined ? {} : { seriesId: text(event.seriesId) }),
    // Servidores anteriores à repetição não o enviam (ADR-043).
    ...(event.recurrenceId === undefined
      ? {}
      : { recurrenceId: nullable(text)(event.recurrenceId) }),
    ...(event.recurrenceDate === undefined
      ? {}
      : { recurrenceDate: nullable(text)(event.recurrenceDate) }),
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
const dateBody = ({ startsAt, endDate, endTime }: EventDateInput) => ({
  startsAt,
  endDate,
  endTime,
});
const editable = (input: UpdateEventInput) => ({
  title: input.title,
  ...dateBody(input),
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
    create: ({ ministryId, type, otherDates = [], ...input }) =>
      ask(
        `/ministries/${segment(ministryId)}/events`,
        parseEvent,
        {
          method: 'POST',
          body: {
            type,
            ...editable(input),
            // Só quando há: um servidor anterior às várias datas recusa o campo.
            ...(otherDates.length > 0 ? { otherDates: otherDates.map(dateBody) } : {}),
          },
        },
        201,
      ),
    addDate: (eventId, date) =>
      ask(`${eventPath(eventId)}/dates`, parseEvent, { method: 'POST', body: dateBody(date) }, 201),
    update: (eventId, input, expectedVersion) =>
      ask(eventPath(eventId), parseEvent, {
        method: 'PATCH',
        body: editable(input),
        headers: { 'if-match': `"${expectedVersion}"` },
      }),
    convertRehearsal: (eventId, input, expectedVersion) =>
      ask(`${eventPath(eventId)}/conversion`, parseEvent, {
        method: 'POST',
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
