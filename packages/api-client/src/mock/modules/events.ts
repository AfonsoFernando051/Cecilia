import { isEventEditable, type MinistryEvent } from '@missa/domain';
import { ApiError } from '../../errors';
import type { EventsApi, UpdateEventInput } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

function validate(input: UpdateEventInput): void {
  const invalid =
    !input.title.trim() ||
    !input.location.trim() ||
    Number.isNaN(new Date(input.startsAt).getTime());
  if (invalid) throw new ApiError('validation');
}

/** Só os campos editáveis, normalizados; o restante da entrada é descartado. */
function editableFields({ title, startsAt, timezone, location }: UpdateEventInput) {
  return {
    title: title.trim(),
    startsAt: new Date(startsAt).toISOString(),
    timezone,
    location: location.trim(),
  };
}

export function createEventsApi(ctx: MockContext): EventsApi {
  const findEvent = (eventId: string): MinistryEvent => {
    const event = ctx.db().events.find((e) => e.id === eventId);
    if (!event) throw new ApiError('not_found');
    ctx.requireMembership(event.ministryId);
    return event;
  };

  const replace = (changed: MinistryEvent): MinistryEvent => {
    const db = ctx.db();
    db.events = db.events.map((e) => (e.id === changed.id ? changed : e));
    return copy(changed);
  };

  return {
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
      validate(input);
      const event: MinistryEvent = {
        ...editableFields(input),
        ministryId: input.ministryId,
        type: input.type,
        id: ctx.createId('event'),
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
      validate(input);
      return replace({ ...event, ...editableFields(input), version: event.version + 1 });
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
