import { seriesIdOf, shareRefusal } from '@missa/domain';
import { ApiError } from '../../errors';
import type { SetlistSharingApi } from '../../ports';
import type { MockContext } from '../context';
import { copy, type MockDatabase } from '../database';
import { deliverable } from './offline';

/** Quem compartilhou: o ministério ou, no espaço pessoal, a pessoa. */
export function sourceOf(db: MockDatabase, ministryId: string) {
  const ministry = db.ministries.find((m) => m.id === ministryId);
  if (!ministry) throw new ApiError('not_found', 'share-not-found');
  if (ministry.kind === 'group') return { name: ministry.name, personal: false };
  const owner = db.memberships.get(ministryId)?.members[0];
  const user = db.users.find((u) => u.id === owner?.userId);
  return { name: user?.displayName ?? ministry.name, personal: true };
}

/** Links do repertório publicado (BR40). O servidor real guarda só o hash do código (ADR-041). */
export function createSharingApi(ctx: MockContext): SetlistSharingApi {
  const eventOf = (eventId: string) => {
    const event = ctx.db().events.find((e) => e.id === eventId);
    if (!event) throw new ApiError('not_found');
    ctx.requireMembership(event.ministryId);
    return event;
  };
  const linksOf = (eventId: string) =>
    ctx.db().setlistShares.filter((share) => share.eventId === eventId);

  return {
    async status(eventId) {
      await ctx.simulate();
      const event = eventOf(eventId);
      const links = linksOf(eventId);
      return {
        canShare: ctx.can(event.ministryId, 'publish_setlists'),
        activeLinks: links.length,
        sharedSince: links.at(-1)?.createdAt ?? null,
      };
    },
    async create(eventId) {
      await ctx.simulate();
      const event = eventOf(eventId);
      ctx.requireCapability(event.ministryId, 'publish_setlists');
      const published = (ctx.db().setlists.get(seriesIdOf(event))?.revisions.length ?? 0) > 0;
      const refusal = shareRefusal(event, published);
      if (refusal) throw new ApiError('conflict', refusal);
      // Os códigos reais têm 32 caracteres em base64url (ADR-041).
      const code = ctx
        .createId('share')
        .replace(/[^A-Za-z0-9_-]/g, '_')
        .padEnd(32, '0');
      ctx.db().setlistShares.push({
        code,
        eventId,
        ministryId: event.ministryId,
        createdAt: ctx.now().toISOString(),
      });
      return { code };
    },
    async stop(eventId) {
      await ctx.simulate();
      const event = eventOf(eventId);
      ctx.requireCapability(event.ministryId, 'publish_setlists');
      const db = ctx.db();
      db.setlistShares = db.setlistShares.filter((share) => share.eventId !== eventId);
    },
    async open(code) {
      await ctx.simulate();
      const db = ctx.db();
      const share = db.setlistShares.find((entry) => entry.code === code);
      const event = db.events.find((e) => e.id === share?.eventId);
      // As datas do mesmo evento dividem o repertório, que é da primeira (BR39).
      const revision = event ? db.setlists.get(seriesIdOf(event))?.revisions.at(-1) : undefined;
      // O evento que mudou de ministério ou foi cancelado leva os links junto.
      if (
        !share ||
        !event ||
        !revision ||
        event.ministryId !== share.ministryId ||
        shareRefusal(event, true)
      ) {
        throw new ApiError('not_found', 'share-not-found');
      }
      const { items, payloads } = deliverable(db, revision.items);
      return copy({
        code,
        source: sourceOf(db, share.ministryId),
        event: {
          title: event.title,
          type: event.type,
          startsAt: event.startsAt,
          endDate: event.endDate,
          timezone: event.timezone,
        },
        revision: revision.number,
        publishedAt: revision.publishedAt,
        ...(revision.momentsType ? { momentsType: revision.momentsType } : {}),
        items,
        payloads,
      });
    },
  };
}
