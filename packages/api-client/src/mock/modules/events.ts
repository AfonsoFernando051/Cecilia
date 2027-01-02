import {
  checkAnotherEventDate,
  checkEventDates,
  checkEventFinish,
  checkEventPeriod,
  checkRehearsalConversion,
  convertRehearsalSetlist,
  datesOfEvent,
  isEventEditable,
  isEventFinished,
  detachesFromRule,
  seriesIdOf,
  type EventType,
  type MinistryEvent,
  rosterAnswersExpire,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { EventDateInput, EventsApi, UpdateEventInput } from '../../ports';
import type { MockContext } from '../context';
import { askRosterAgain } from './rosters';
import { copy } from '../database';
import { findOrCreateLocation, suggestLocations } from '../locations';

function validate(type: EventType, input: UpdateEventInput): void {
  const invalid =
    !input.title.trim() ||
    !input.location.trim() ||
    Number.isNaN(new Date(input.startsAt).getTime());
  if (invalid) throw new ApiError('validation');
  requireValid(checkEventPeriod({ ...input, type }));
}

function requireValid(error: string | null): void {
  if (error) throw new ApiError('validation', error);
}

/** Só os campos editáveis, normalizados; o restante da entrada é descartado. */
function editableFields(input: UpdateEventInput) {
  return {
    title: input.title.trim(),
    startsAt: new Date(input.startsAt).toISOString(),
    endDate: input.endDate,
    endTime: input.endTime,
    timezone: input.timezone,
    location: input.location.trim(),
  };
}

export function createEventsApi(ctx: MockContext): EventsApi {
  const findEvent = (eventId: string): MinistryEvent => {
    const event = ctx.db().events.find((e) => e.id === eventId);
    if (!event) throw new ApiError('not_found');
    ctx.requireMembership(event.ministryId);
    return event;
  };

  /** Liga o evento ao local do ministério e devolve o nome que o local já tem. */
  const placeEvent = (eventId: string, ministryId: string, name: string): string => {
    const db = ctx.db();
    const place = findOrCreateLocation(db.locations, { ministryId, name }, () =>
      ctx.createId('location'),
    );
    db.eventLocations.set(eventId, place.id);
    return place.name;
  };

  const replace = (changed: MinistryEvent): MinistryEvent => {
    const db = ctx.db();
    db.events = db.events.map((e) => (e.id === changed.id ? changed : e));
    return copy(changed);
  };

  /** A ocorrência de uma repetição não ganha outras datas nem muda de ministério (BR43). */
  const requireStandalone = (event: MinistryEvent) => {
    if (event.recurrenceId) throw new ApiError('conflict', 'recurring-event');
  };

  /** O mesmo evento em outra data: o que não é dela vem da data de origem (BR39). */
  const repeat = (source: MinistryEvent, date: EventDateInput): MinistryEvent => {
    const db = ctx.db();
    const event: MinistryEvent = {
      ...source,
      id: ctx.createId('event'),
      seriesId: seriesIdOf(source),
      startsAt: new Date(date.startsAt).toISOString(),
      endDate: date.endDate,
      endTime: date.endTime,
      status: 'scheduled',
      finishedAt: null,
      version: 1,
    };
    db.events.push(event);
    const place = db.eventLocations.get(source.id);
    if (place) db.eventLocations.set(event.id, place);
    return copy(event);
  };

  /** O evento na versão que a pessoa abriu, para quem o gerencia. */
  const openForChange = (eventId: string, expectedVersion: number): MinistryEvent => {
    const event = findEvent(eventId);
    ctx.requireCapability(event.ministryId, 'manage_events');
    if (!isEventEditable(event)) throw new ApiError('conflict', 'event-cancelled');
    if (expectedVersion !== event.version) throw new ApiError('conflict', 'stale-event');
    return event;
  };

  /** Texto intocado mantém o vínculo e a grafia que o evento já mostra. */
  const placeChanged = (event: MinistryEvent, location: string): string =>
    location === event.location ? location : placeEvent(event.id, event.ministryId, location);

  return {
    async suggestLocations(ministryId, search) {
      await ctx.simulate();
      ctx.requireCapability(ministryId, 'manage_events');
      const db = ctx.db();
      const used = new Set(db.eventLocations.values());
      return suggestLocations(db.locations, used, { ministryId, search });
    },
    async list(ministryId) {
      await ctx.simulate();
      ctx.requireMembership(ministryId);
      return copy(
        ctx
          .db()
          .events.filter((e) => e.ministryId === ministryId)
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
      );
    },
    async get(eventId) {
      await ctx.simulate();
      const event = ctx.db().events.find((e) => e.id === eventId);
      if (!event) throw new ApiError('not_found');
      ctx.requireEventReader(event);
      return copy(event);
    },
    async create(input) {
      await ctx.simulate();
      ctx.requireCapability(input.ministryId, 'manage_events');
      const { otherDates = [] } = input;
      for (const date of [input, ...otherDates]) validate(input.type, { ...input, ...date });
      requireValid(checkEventDates([input, ...otherDates].map(({ startsAt }) => startsAt)));
      const id = ctx.createId('event');
      const fields = editableFields(input);
      const event: MinistryEvent = {
        ...fields,
        location: placeEvent(id, input.ministryId, fields.location),
        ministryId: input.ministryId,
        createdBy: ctx.requireUser().id,
        type: input.type,
        id,
        seriesId: id,
        recurrenceId: null,
        recurrenceDate: null,
        status: 'scheduled',
        version: 1,
      };
      const db = ctx.db();
      db.events.push(event);
      // Um repertório para todas as datas, sob o id da primeira.
      db.setlists.set(event.id, {
        draft: { items: [] },
        draftVersion: 1,
        revisions: [],
        publications: new Map(),
      });
      for (const date of otherDates) repeat(event, date);
      return copy(event);
    },
    async addDate(eventId, date) {
      await ctx.simulate();
      const event = findEvent(eventId);
      ctx.requireCapability(event.ministryId, 'manage_events');
      if (!isEventEditable(event)) throw new ApiError('conflict', 'event-cancelled');
      requireStandalone(event);
      validate(event.type, { ...event, ...date });
      requireValid(checkAnotherEventDate(datesOfEvent(ctx.db().events, event), date.startsAt));
      return repeat(event, date);
    },
    async update(eventId, input, expectedVersion) {
      await ctx.simulate();
      const event = openForChange(eventId, expectedVersion);
      validate(event.type, input);
      const dates = datesOfEvent(ctx.db().events, event);
      const others = dates.filter(({ id }) => id !== eventId);
      requireValid(checkAnotherEventDate(others, input.startsAt));
      const fields = editableFields(input);
      const location = placeChanged(event, fields.location);
      // A ocorrência que muda de título, horário ou local deixa de receber as mudanças da regra.
      const occurrence = ctx.db().occurrences.get(eventId);
      if (occurrence && detachesFromRule(event, { ...fields, location }))
        occurrence.detached = true;
      if (fields.title !== event.title) {
        for (const date of others) {
          replace({ ...date, title: fields.title, version: date.version + 1 });
        }
      }
      if (rosterAnswersExpire(event, fields, ctx.now())) askRosterAgain(ctx, eventId);
      return replace({ ...event, ...fields, location, version: event.version + 1 });
    },
    async convertRehearsal(eventId, input, expectedVersion) {
      await ctx.simulate();
      const db = ctx.db();
      const event = openForChange(eventId, expectedVersion);
      const dates = datesOfEvent(db.events, event);
      const refused = checkRehearsalConversion(event, dates.length, ctx.now());
      if (refused) throw new ApiError('conflict', refused);
      const setlist = db.setlists.get(seriesIdOf(event));
      if (!setlist) throw new ApiError('not_found');
      const converted = convertRehearsalSetlist(setlist.draft, setlist.revisions.at(-1) ?? null);
      if (!converted.ok) throw new ApiError('conflict', converted.error);
      const { type, draft } = converted.value;
      validate(type, input);
      const fields = editableFields(input);
      const location = placeChanged(event, fields.location);
      setlist.draft = draft;
      setlist.draftVersion += 1;
      // O tipo do evento passa a dizer os momentos.
      setlist.revisions = setlist.revisions.map(({ momentsType: _, ...revision }) => revision);
      if (rosterAnswersExpire(event, fields, ctx.now())) askRosterAgain(ctx, eventId);
      return replace({ ...event, ...fields, location, type, version: event.version + 1 });
    },
    async transfer(eventId, ministryId, expectedVersion) {
      await ctx.simulate();
      const event = findEvent(eventId);
      ctx.requireCapability(event.ministryId, 'manage_events');
      if (event.createdBy !== ctx.requireUser().id)
        throw new ApiError('forbidden', 'event-transfer-creator');
      if (!isEventEditable(event)) throw new ApiError('conflict', 'event-cancelled');
      if (event.version !== expectedVersion) throw new ApiError('conflict', 'stale-event');
      requireStandalone(event);
      if (event.ministryId === ministryId)
        throw new ApiError('validation', 'event-transfer-same-ministry');
      ctx.requireCapability(ministryId, 'manage_events');
      for (const date of datesOfEvent(ctx.db().events, event)) {
        placeEvent(date.id, ministryId, date.location);
        replace({ ...date, ministryId, version: date.version + 1 });
        // A escala é do ministério de origem (BR59).
        ctx.db().rosters.delete(date.id);
      }
      return copy(findEvent(eventId));
    },
    async finish(eventId) {
      await ctx.simulate();
      const event = findEvent(eventId);
      ctx.requireCapability(event.ministryId, 'manage_events');
      if (!isEventEditable(event)) throw new ApiError('conflict', 'event-cancelled');
      // Repetir não conta como mudança.
      if (isEventFinished(event)) return copy(event);
      const now = ctx.now();
      const error = checkEventFinish(event, now);
      if (error) throw new ApiError('validation', error);
      return replace({ ...event, finishedAt: now.toISOString(), version: event.version + 1 });
    },
    async cancel(eventId) {
      await ctx.simulate();
      const event = findEvent(eventId);
      ctx.requireCapability(event.ministryId, 'manage_events');
      // Definitivo: repetir não conta como mudança.
      if (!isEventEditable(event)) return copy(event);
      return replace({ ...event, status: 'cancelled', version: event.version + 1 });
    },
  };
}
