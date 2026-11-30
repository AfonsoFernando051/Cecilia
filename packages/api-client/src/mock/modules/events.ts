import type { MinistryEvent } from '@missa/domain';
import { ApiError } from '../../errors';
import type { CreateEventInput, EventsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';

function validate(input: CreateEventInput): void {
  const invalid =
    !input.title.trim() ||
    !input.location.trim() ||
    Number.isNaN(new Date(input.startsAt).getTime());
  if (invalid) throw new ApiError('validation');
}

export function createEventsApi(ctx: MockContext): EventsApi {
  const findEvent = (eventId: string): MinistryEvent => {
    const event = ctx.db().events.find((e) => e.id === eventId);
    if (!event) throw new ApiError('not_found');
    ctx.requireMembership(event.ministryId);
    return event;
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
        ...input,
        id: ctx.createId('event'),
        title: input.title.trim(),
        location: input.location.trim(),
        startsAt: new Date(input.startsAt).toISOString(),
        status: 'scheduled',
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
    async cancel(eventId) {
      await ctx.simulate();
      const event = findEvent(eventId);
      ctx.requireCapability(event.ministryId, 'manage_events');
      const db = ctx.db();
      const cancelled: MinistryEvent = { ...event, status: 'cancelled' };
      db.events = db.events.map((e) => (e.id === eventId ? cancelled : e));
      return copy(cancelled);
    },
  };
}
