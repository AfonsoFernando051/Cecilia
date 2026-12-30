import {
  draftMoments,
  checkRecurrenceRule,
  endingBefore,
  isRecurringEventType,
  localDateOf,
  occurrenceDates,
  occurrencesDue,
  RECURRENCES_PER_MINISTRY_MAX,
  seriesIdOf,
  toUtcIso,
  type EventRecurrence,
  type MinistryEvent,
  type RecurrenceRule,
  rosterAnswersExpire,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { RecurrencesApi } from '../../ports';
import type { MockContext } from '../context';
import { askRosterAgain } from './rosters';
import { copy, type MockDatabase } from '../database';
import { findOrCreateLocation } from '../locations';

type Fields = Pick<EventRecurrence, 'title' | 'location' | 'timezone' | 'startTime'>;

function requireValid(rule: RecurrenceRule): void {
  const error = checkRecurrenceRule(rule);
  if (error) throw new ApiError('validation', error);
}

function startOf(date: string, { startTime, timezone }: Fields): string {
  const startsAt = toUtcIso(date, startTime, timezone);
  if (!startsAt) throw new ApiError('validation', 'invalid-recurrence');
  return startsAt;
}

const isActive = (recurrence: EventRecurrence) => recurrence.endedAt === null;

/** O repertório já começou: tem músicas ou momentos no rascunho ou uma publicação. */
function hasSetlist(db: MockDatabase, event: MinistryEvent): boolean {
  const setlist = db.setlists.get(seriesIdOf(event));
  return Boolean(
    setlist && (draftMoments(setlist.draft).length > 0 || setlist.revisions.length > 0),
  );
}

/** Eventos que se repetem, como o servidor faz (BR42, BR43, ADR-043). */
export function createRecurrencesApi(ctx: MockContext): RecurrencesApi {
  const findRecurrence = (recurrenceId: string): EventRecurrence => {
    const recurrence = ctx.db().recurrences.find(({ id }) => id === recurrenceId);
    if (!recurrence) throw new ApiError('not_found');
    ctx.requireMembership(recurrence.ministryId);
    return recurrence;
  };

  const place = (ministryId: string, name: string) => {
    const db = ctx.db();
    return findOrCreateLocation(db.locations, { ministryId, name: name.trim() }, () =>
      ctx.createId('location'),
    );
  };

  /** Cria as ocorrências que faltam até 90 dias à frente, cada uma com repertório próprio. */
  const generate = (recurrence: EventRecurrence, locationId: string): MinistryEvent[] => {
    const db = ctx.db();
    const existing = new Set(
      db.events.flatMap((event) =>
        event.recurrenceId === recurrence.id ? [db.occurrences.get(event.id)?.date] : [],
      ),
    );
    return occurrencesDue(recurrence, ctx.now())
      .filter(({ date }) => !existing.has(date))
      .map(({ date, startsAt }) => {
        const id = ctx.createId('event');
        const event: MinistryEvent = {
          id,
          ministryId: recurrence.ministryId,
          seriesId: id,
          recurrenceId: recurrence.id,
          recurrenceDate: date,
          createdBy: ctx.requireUser().id,
          type: recurrence.type,
          title: recurrence.title,
          startsAt,
          endDate: null,
          endTime: null,
          timezone: recurrence.timezone,
          location: recurrence.location,
          status: 'scheduled',
          finishedAt: null,
          version: 1,
        };
        db.events.push(event);
        db.occurrences.set(id, { date, detached: false });
        db.eventLocations.set(id, locationId);
        db.setlists.set(id, {
          draft: { items: [] },
          draftVersion: 1,
          revisions: [],
          publications: new Map(),
        });
        return copy(event);
      });
  };

  const changeable = (recurrenceId: string, fromDate: string, expectedVersion: number) => {
    const recurrence = findRecurrence(recurrenceId);
    ctx.requireCapability(recurrence.ministryId, 'manage_events');
    if (!isActive(recurrence)) throw new ApiError('conflict', 'recurrence-ended');
    if (recurrence.version !== expectedVersion) throw new ApiError('conflict', 'stale-recurrence');
    const today = localDateOf(ctx.now().toISOString(), recurrence.timezone);
    if (fromDate < today) throw new ApiError('validation', 'recurrence-change-in-past');
    return recurrence;
  };

  const endRule = (recurrence: EventRecurrence, fromDate: string): EventRecurrence => {
    const ended: EventRecurrence = {
      ...recurrence,
      rule: endingBefore(recurrence.rule, fromDate),
      endedAt: ctx.now().toISOString(),
      version: recurrence.version + 1,
    };
    const db = ctx.db();
    db.recurrences = db.recurrences.map((r) => (r.id === ended.id ? ended : r));
    return ended;
  };

  /**
   * As ocorrências a partir da data, da mais próxima à mais distante: as que já começaram, que
   * são passado, e as que ainda vêm.
   */
  const from = (recurrenceId: string, fromDate: string) => {
    const db = ctx.db();
    const now = ctx.now().getTime();
    const occurrences = db.events
      .flatMap((event) => {
        const occurrence = db.occurrences.get(event.id);
        const fromThere =
          event.recurrenceId === recurrenceId && occurrence && occurrence.date >= fromDate;
        return fromThere ? [{ event, ...occurrence }] : [];
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    const hasStarted = ({ event }: (typeof occurrences)[number]) =>
      Date.parse(event.startsAt) <= now;
    return {
      started: occurrences.filter(hasStarted),
      following: occurrences.filter((occurrence) => !hasStarted(occurrence)),
    };
  };

  /** A intocada sai com o repertório vazio; a preparada ou editada à parte fica avulsa. */
  const leave = (leaving: ReturnType<typeof from>['following']): number => {
    const db = ctx.db();
    const removed = new Set(
      leaving
        .filter(
          ({ event, detached }) =>
            !detached && !hasSetlist(db, event) && !db.rosters.get(event.id)?.length,
        )
        .map(({ event }) => event.id),
    );
    const released = new Set(leaving.map(({ event }) => event.id).filter((id) => !removed.has(id)));
    db.events = db.events.flatMap((event) => {
      if (removed.has(event.id)) return [];
      return released.has(event.id)
        ? [{ ...event, recurrenceId: null, recurrenceDate: null }]
        : [event];
    });
    for (const id of [...removed, ...released]) db.occurrences.delete(id);
    for (const id of removed) {
      db.setlists.delete(id);
      db.eventLocations.delete(id);
    }
    return released.size;
  };

  return {
    async list(ministryId) {
      await ctx.simulate();
      ctx.requireMembership(ministryId);
      return copy(ctx.db().recurrences.filter((r) => r.ministryId === ministryId && isActive(r)));
    },
    async get(recurrenceId) {
      await ctx.simulate();
      return copy(findRecurrence(recurrenceId));
    },
    async create(input) {
      await ctx.simulate();
      ctx.requireCapability(input.ministryId, 'manage_events');
      if (!isRecurringEventType(input.type)) {
        throw new ApiError('validation', 'event-type-not-recurring');
      }
      if (!input.title.trim() || !input.location.trim()) throw new ApiError('validation');
      requireValid(input.rule);
      const db = ctx.db();
      const active = db.recurrences.filter((r) => r.ministryId === input.ministryId && isActive(r));
      if (active.length >= RECURRENCES_PER_MINISTRY_MAX) {
        throw new ApiError('conflict', 'too-many-recurrences');
      }
      const location = place(input.ministryId, input.location);
      const recurrence: EventRecurrence = {
        id: ctx.createId('recurrence'),
        ministryId: input.ministryId,
        type: input.type,
        title: input.title.trim(),
        location: location.name,
        timezone: input.timezone,
        startTime: input.startTime,
        rule: input.rule,
        endedAt: null,
        version: 1,
      };
      db.recurrences.push(recurrence);
      const [first] = generate(recurrence, location.id);
      if (!first) {
        // Como a transação do servidor, que desfaz a regra.
        db.recurrences.pop();
        throw new ApiError('validation', 'recurrence-without-occurrences');
      }
      return { recurrence: copy(recurrence), firstOccurrence: first };
    },
    async change(recurrenceId, input, expectedVersion) {
      await ctx.simulate();
      const current = changeable(recurrenceId, input.fromDate, expectedVersion);
      const rule = { startsOn: input.fromDate, pattern: input.pattern, end: input.end };
      requireValid(rule);
      if (!input.title.trim() || !input.location.trim()) throw new ApiError('validation');
      const location = place(current.ministryId, input.location);
      endRule(current, input.fromDate);
      const next: EventRecurrence = {
        ...current,
        id: ctx.createId('recurrence'),
        title: input.title.trim(),
        location: location.name,
        timezone: input.timezone,
        startTime: input.startTime,
        rule,
        endedAt: null,
        version: 1,
      };
      const db = ctx.db();
      db.recurrences.push(next);
      const { started, following } = from(current.id, input.fromDate);
      const lastDate = [...started, ...following].at(-1)?.date ?? input.fromDate;
      const kept = new Set(occurrenceDates(rule, input.fromDate, lastDate));
      // A que já começou passa para a regra nova como estava: assim o dia não ganha outra.
      const startedIds = new Set(
        started.filter(({ date }) => kept.has(date)).map(({ event }) => event.id),
      );
      const staying = new Map(
        following.filter(({ date }) => kept.has(date)).map((o) => [o.event.id, o]),
      );
      db.events = db.events.map((event) => {
        if (startedIds.has(event.id)) return { ...event, recurrenceId: next.id };
        const occurrence = staying.get(event.id);
        if (!occurrence) return event;
        const follows = !occurrence.detached && event.status === 'scheduled';
        if (!follows) return { ...event, recurrenceId: next.id };
        db.eventLocations.set(event.id, location.id);
        const startsAt = startOf(occurrence.date, next);
        if (rosterAnswersExpire(event, { ...event, startsAt }, ctx.now()))
          askRosterAgain(ctx, event.id);
        return {
          ...event,
          recurrenceId: next.id,
          title: next.title,
          startsAt,
          timezone: next.timezone,
          location: next.location,
          version: event.version + 1,
        };
      });
      const releasedCount = leave(following.filter(({ date }) => !kept.has(date)));
      generate(next, location.id);
      return { recurrence: copy(next), releasedCount };
    },
    async end(recurrenceId, fromDate, expectedVersion) {
      await ctx.simulate();
      const current = changeable(recurrenceId, fromDate, expectedVersion);
      const ended = endRule(current, fromDate);
      const releasedCount = leave(from(current.id, fromDate).following);
      return { recurrence: copy(ended), releasedCount };
    },
  };
}
