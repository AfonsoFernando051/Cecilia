import { guestInvitationRefusal, seriesIdOf, type MinistryEvent } from '@missa/domain';
import { ApiError } from '../../errors';
import type { EventGuestsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy, type StoredGuest } from '../database';
import { sourceOf } from './sharing';

/** Convites para tocar num evento, com as mesmas recusas do servidor real (BR62, ADR-055). */
export function createEventGuestsApi(ctx: MockContext): EventGuestsApi {
  const sameSeries = (
    event: MinistryEvent,
    { seriesId, ministryId }: { readonly seriesId: string; readonly ministryId: string },
  ) => seriesId === seriesIdOf(event) && ministryId === event.ministryId;

  const findEvent = (eventId: string): MinistryEvent => {
    const event = ctx.db().events.find(({ id }) => id === eventId);
    if (!event) throw new ApiError('not_found');
    return event;
  };
  const managed = (eventId: string): MinistryEvent => {
    const event = findEvent(eventId);
    ctx.requireCapability(event.ministryId, 'manage_events');
    return event;
  };
  const requireOpen = (event: MinistryEvent) => {
    const refusal = guestInvitationRefusal(event, ctx.now());
    if (refusal) throw new ApiError('conflict', refusal);
  };
  const invited = (code: string) => {
    const link = ctx.db().guestLinks.find((entry) => entry.code === code);
    const event = link && ctx.db().events.find(({ id }) => id === link.eventId);
    if (!link || !event || event.ministryId !== link.ministryId) {
      throw new ApiError('not_found', 'event-invitation-not-found');
    }
    requireOpen(event);
    return { link, event };
  };
  const isMember = (ministryId: string, userId: string) =>
    ctx
      .db()
      .memberships.get(ministryId)
      ?.members.some((member) => member.userId === userId && member.status === 'active') ?? false;
  const replaceGuest = (event: MinistryEvent, userId: string, next: StoredGuest | null) => {
    const db = ctx.db();
    db.guests = [
      ...db.guests.filter((guest) => !(guest.userId === userId && sameSeries(event, guest))),
      ...(next ? [next] : []),
    ];
  };
  const guestIn = (event: MinistryEvent, userId: string) =>
    ctx.db().guests.find((guest) => guest.userId === userId && sameSeries(event, guest));

  return {
    async of(eventId) {
      await ctx.simulate();
      const event = managed(eventId);
      const { guestLinks, guests, users } = ctx.db();
      const named = guests
        .filter((guest) => sameSeries(event, guest) && guest.removedAt === null)
        .flatMap(({ userId }) => {
          const user = users.find(({ id }) => id === userId);
          return user ? [{ userId, displayName: user.displayName }] : [];
        });
      return {
        activeLinks: guestLinks.filter((link) => sameSeries(event, link)).length,
        guests: named.sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR')),
      };
    },
    async createLink(eventId) {
      await ctx.simulate();
      const event = managed(eventId);
      requireOpen(event);
      // Os códigos reais têm 32 caracteres em base64url.
      const code = ctx
        .createId('guest')
        .replace(/[^A-Za-z0-9_-]/g, '_')
        .padEnd(32, '0');
      const db = ctx.db();
      db.guestLinksCreated += 1;
      db.guestLinks.push({
        code,
        eventId,
        seriesId: seriesIdOf(event),
        ministryId: event.ministryId,
        order: db.guestLinksCreated,
      });
      return { code };
    },
    async stopLinks(eventId) {
      await ctx.simulate();
      const event = managed(eventId);
      const db = ctx.db();
      db.guestLinks = db.guestLinks.filter((link) => !sameSeries(event, link));
    },
    async remove(eventId, userId) {
      await ctx.simulate();
      const leaving = ctx.requireUser().id === userId;
      const event = leaving ? findEvent(eventId) : managed(eventId);
      const guest = guestIn(event, userId);
      if (!guest || guest.removedAt !== null) return;
      replaceGuest(
        event,
        userId,
        leaving ? null : { ...guest, removedAt: ctx.db().guestLinksCreated },
      );
    },
    async preview(code) {
      await ctx.simulate();
      const { event } = invited(code);
      const { title, type, startsAt, endDate, endTime, timezone, location } = event;
      return {
        host: sourceOf(ctx.db(), event.ministryId),
        event: { title, type, startsAt, endDate, endTime, timezone, location },
      };
    },
    async accept(code) {
      await ctx.simulate();
      const { id } = ctx.requireUser();
      const { link, event } = invited(code);
      if (isMember(event.ministryId, id)) return copy(event);
      const removedAt = guestIn(event, id)?.removedAt ?? null;
      if (removedAt !== null && link.order <= removedAt) {
        throw new ApiError('conflict', 'guest-removed');
      }
      const { seriesId, ministryId } = link;
      replaceGuest(event, id, { seriesId, ministryId, userId: id, removedAt: null });
      return copy(event);
    },
    async mine() {
      await ctx.simulate();
      const { id } = ctx.requireUser();
      const db = ctx.db();
      return copy(
        db.events
          .filter((event) => guestIn(event, id)?.removedAt === null)
          .filter((event) => !isMember(event.ministryId, id))
          .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
          .map((event) => ({ event, host: sourceOf(db, event.ministryId) })),
      );
    },
  };
}
