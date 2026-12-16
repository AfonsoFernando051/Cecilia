import {
  EVENT_TYPES,
  MONTH_WEEKS,
  type EventRecurrence,
  type MonthWeek,
  type RecurrenceEnd,
  type RecurrencePattern,
  type Weekday,
} from '@missa/domain';
import { ApiError } from '../errors';
import type { RecurrenceChanged, RecurrencesApi } from '../ports';
import { parseEvent } from './events';
import { requester, type Send } from './http';
import { integer, listOf, nullable, oneOf, record, text } from './responses';

const WEEKDAYS: readonly Weekday[] = [0, 1, 2, 3, 4, 5, 6];
const FREQUENCIES = ['daily', 'weekly', 'monthly-day', 'monthly-weekday', 'yearly'] as const;

/** Um número de uma lista fechada, como o dia da semana; fora dela, a resposta é inesperada. */
function numberOf<Option extends number>(options: readonly Option[], value: unknown): Option {
  const found = options.find((option) => option === value);
  if (found === undefined) throw new ApiError('server', 'unexpected_response');
  return found;
}

const weekday = (value: unknown) => numberOf(WEEKDAYS, value);
const monthWeek = (value: unknown): MonthWeek => numberOf(MONTH_WEEKS, value);

function parsePattern(value: unknown): RecurrencePattern {
  const pattern = record(value);
  const frequency = oneOf(FREQUENCIES, pattern.frequency);
  const interval = integer(pattern.interval);
  switch (frequency) {
    case 'weekly':
      return { frequency, interval, weekdays: listOf(weekday)(pattern.weekdays) };
    case 'monthly-day':
      return { frequency, interval, monthDay: integer(pattern.monthDay) };
    case 'monthly-weekday':
      return {
        frequency,
        interval,
        monthWeek: monthWeek(pattern.monthWeek),
        weekday: weekday(pattern.weekday),
      };
    default:
      return { frequency, interval };
  }
}

function parseEnd(value: unknown): RecurrenceEnd {
  const end = record(value);
  const kind = oneOf(['never', 'until', 'count'], end.kind);
  if (kind === 'until') return { kind, until: text(end.until) };
  if (kind === 'count') return { kind, count: integer(end.count) };
  return { kind };
}

export function parseRecurrence(value: unknown): EventRecurrence {
  const recurrence = record(value);
  const rule = record(recurrence.rule);
  return {
    id: text(recurrence.id),
    ministryId: text(recurrence.ministryId),
    type: oneOf(EVENT_TYPES, recurrence.type),
    title: text(recurrence.title),
    location: text(recurrence.location),
    timezone: text(recurrence.timezone),
    startTime: text(recurrence.startTime),
    rule: {
      startsOn: text(rule.startsOn),
      pattern: parsePattern(rule.pattern),
      end: parseEnd(rule.end),
    },
    endedAt: nullable(text)(recurrence.endedAt),
    version: integer(recurrence.version),
  };
}

function parseChanged(value: unknown): RecurrenceChanged {
  const changed = record(value);
  return {
    recurrence: parseRecurrence(changed.recurrence),
    releasedCount: integer(changed.releasedCount),
  };
}

const segment = encodeURIComponent;
const recurrencePath = (recurrenceId: string) => `/recurrences/${segment(recurrenceId)}`;
const versioned = (expectedVersion: number) => ({ 'if-match': `"${expectedVersion}"` });

/** Eventos que se repetem (BR42, BR43, ADR-043). */
export function createHttpRecurrencesApi(send: Send): RecurrencesApi {
  const ask = requester(send);
  return {
    list: (ministryId) =>
      ask(`/ministries/${segment(ministryId)}/recurrences`, listOf(parseRecurrence)),
    get: (recurrenceId) => ask(recurrencePath(recurrenceId), parseRecurrence),
    create: ({ ministryId, type, title, location, timezone, startTime, rule }) =>
      ask(
        `/ministries/${segment(ministryId)}/recurrences`,
        (value) => {
          const created = record(value);
          return {
            recurrence: parseRecurrence(created.recurrence),
            firstOccurrence: parseEvent(created.firstOccurrence),
          };
        },
        // A API recusa campos desconhecidos.
        { method: 'POST', body: { type, title, location, timezone, startTime, rule } },
        201,
      ),
    change: (recurrenceId, input, expectedVersion) =>
      ask(`${recurrencePath(recurrenceId)}/changes`, parseChanged, {
        method: 'POST',
        body: {
          fromDate: input.fromDate,
          title: input.title,
          location: input.location,
          timezone: input.timezone,
          startTime: input.startTime,
          pattern: input.pattern,
          end: input.end,
        },
        headers: versioned(expectedVersion),
      }),
    end: (recurrenceId, fromDate, expectedVersion) =>
      ask(`${recurrencePath(recurrenceId)}/end`, parseChanged, {
        method: 'POST',
        body: { fromDate },
        headers: versioned(expectedVersion),
      }),
  };
}
