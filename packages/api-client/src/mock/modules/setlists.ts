import { publishRevision } from '@missa/domain';
import { ApiError } from '../../errors';
import type { SetlistState, SetlistsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy, permissionsOfVersion, type StoredSetlist } from '../database';

export function createSetlistsApi(ctx: MockContext): SetlistsApi {
  const load = (eventId: string): { ministryId: string; setlist: StoredSetlist } => {
    const db = ctx.db();
    const event = db.events.find((e) => e.id === eventId);
    const setlist = db.setlists.get(eventId);
    if (!event || !setlist) throw new ApiError('not_found');
    ctx.requireMembership(event.ministryId);
    return { ministryId: event.ministryId, setlist };
  };

  const toState = (eventId: string, ministryId: string, setlist: StoredSetlist): SetlistState => {
    const canEdit = ctx.can(ministryId, 'manage_setlists');
    return copy({
      eventId,
      // Rascunho é invisível para quem não edita (US03).
      draft: { items: canEdit ? setlist.draft : [] },
      draftVersion: setlist.draftVersion,
      published: setlist.revisions[setlist.revisions.length - 1] ?? null,
      canEdit,
      canPublish: ctx.can(ministryId, 'publish_setlists'),
    });
  };

  return {
    async get(eventId) {
      await ctx.simulate();
      const { ministryId, setlist } = load(eventId);
      return toState(eventId, ministryId, setlist);
    },
    async saveDraft(eventId, draft, expectedVersion) {
      await ctx.simulate();
      const { ministryId, setlist } = load(eventId);
      ctx.requireCapability(ministryId, 'manage_setlists');
      if (expectedVersion !== setlist.draftVersion) throw new ApiError('conflict', 'stale-draft');
      // Versão em moderação ou recusada não pode circular em repertórios nem downloads (RF08).
      const unpublished = new Set(
        ctx
          .db()
          .songs.flatMap((entry) => entry.versions)
          .filter((version) => version.status !== 'published')
          .map((version) => version.id),
      );
      if (draft.items.some((item) => unpublished.has(item.songVersionId))) {
        throw new ApiError('validation', 'unpublished-version');
      }
      // Um tom diferente do original exige a transposição concedida; um item que já usava o
      // tom continua (ADR-014).
      const db = ctx.db();
      const today = ctx.now().toISOString().slice(0, 10);
      const originalKeys = new Map(
        db.songs.flatMap((entry) => entry.versions).map((v) => [v.id, v.originalKey] as const),
      );
      const kept = new Set(
        setlist.draft.map((item) => `${item.itemKey} ${item.songVersionId} ${item.eventKey}`),
      );
      for (const item of draft.items) {
        const original = originalKeys.get(item.songVersionId);
        const inKey = `${item.itemKey} ${item.songVersionId} ${item.eventKey}`;
        if (
          original !== undefined &&
          item.eventKey !== original &&
          !permissionsOfVersion(db, item.songVersionId, today).transposition &&
          !kept.has(inKey)
        ) {
          throw new ApiError('validation', 'transposition-not-allowed');
        }
      }
      setlist.draft = copy([...draft.items]);
      setlist.draftVersion += 1;
      return toState(eventId, ministryId, setlist);
    },
    async publish(eventId, idempotencyKey) {
      await ctx.simulate();
      const { ministryId, setlist } = load(eventId);
      ctx.requireCapability(ministryId, 'publish_setlists');
      if (!setlist.publications.has(idempotencyKey)) {
        const result = publishRevision({
          draft: { items: setlist.draft },
          previous: setlist.revisions[setlist.revisions.length - 1] ?? null,
          id: ctx.createId('revision'),
          publishedAt: ctx.now().toISOString(),
          publishedBy: ctx.requireUser().id,
        });
        if (!result.ok) throw new ApiError('validation', result.error);
        setlist.revisions.push(copy(result.value));
        setlist.publications.set(idempotencyKey, result.value.number);
      }
      return toState(eventId, ministryId, setlist);
    },
  };
}
