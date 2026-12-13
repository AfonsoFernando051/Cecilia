import {
  checkEventFinish,
  checkEventPeriod,
  isEventEditable,
  isEventFinished,
  type EventType,
  type MinistryEvent,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { EventsApi, UpdateEventInput } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';
import { findOrCreateLocation, suggestLocations } from '../locations';

function validate(type: EventType, input: UpdateEventInput): void {
  const invalid =
    !input.title.trim() ||
    !input.location.trim() ||
    Number.isNaN(new Date(input.startsAt).getTime());
  if (invalid) throw new ApiError('validation');
  const period = checkEventPeriod({ ...input, type });
  if (period) throw new ApiError('validation', period);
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
      return copy(findEvent(eventId));
    },
    async create(input) {
      await ctx.simulate();
      ctx.requireCapability(input.ministryId, 'manage_events');
      validate(input.type, input);
      const id = ctx.createId('event');
      const fields = editableFields(input);
      const event: MinistryEvent = {
        ...fields,
        location: placeEvent(id, input.ministryId, fields.location),
        ministryId: input.ministryId,
        createdBy: ctx.requireUser().id,
        type: input.type,
        id,
        status: 'scheduled',
        version: 1,
      };
      const db = ctx.db();
      db.events.push(event);
      db.setlists.set(event.id, {
        draft: [],
        draftVersion: 1,
        revisions: [],
        publications: new Map(),
      });
      return copy(event);
    },
    async update(eventId, input, expectedVersion) {
      await ctx.simulate();
      const event = findEvent(eventId);
      ctx.requireCapability(event.ministryId, 'manage_events');
      if (!isEventEditable(event)) throw new ApiError('conflict', 'event-cancelled');
      if (expectedVersion !== event.version) throw new ApiError('conflict', 'stale-event');
      validate(event.type, input);
      const fields = editableFields(input);
      // Texto intocado mantém o vínculo e a grafia que o evento já mostra.
      const location =
        fields.location === event.location
          ? event.location
          : placeEvent(eventId, event.ministryId, fields.location);
      return replace({ ...event, ...fields, location, version: event.version + 1 });
    },
    async transfer(eventId, ministryId, expectedVersion) {
      await ctx.simulate();
      const event = findEvent(eventId);
      ctx.requireCapability(event.ministryId, 'manage_events');
      if (event.createdBy !== ctx.requireUser().id)
        throw new ApiError('forbidden', 'event-transfer-creator');
      if (!isEventEditable(event)) throw new ApiError('conflict', 'event-cancelled');
      if (event.version !== expectedVersion) throw new ApiError('conflict', 'stale-event');
      if (event.ministryId === ministryId)
        throw new ApiError('validation', 'event-transfer-same-ministry');
      ctx.requireCapability(ministryId, 'manage_events');
      placeEvent(eventId, ministryId, event.location);
      return replace({ ...event, ministryId, version: event.version + 1 });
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
