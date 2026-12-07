import {
  checkDraftItems,
  checkMomentNames,
  publishRevision,
  type MinistryEvent,
  type SetlistVersionReference,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { SetlistState, SetlistsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy, permissionsOfVersion, type StoredSetlist } from '../database';

export function createSetlistsApi(ctx: MockContext): SetlistsApi {
  const load = (
    eventId: string,
  ): { ministryId: string; type: MinistryEvent['type']; setlist: StoredSetlist } => {
    const db = ctx.db();
    const event = db.events.find((e) => e.id === eventId);
    const setlist = db.setlists.get(eventId);
    if (!event || !setlist) throw new ApiError('not_found');
    ctx.requireMembership(event.ministryId);
    return { ministryId: event.ministryId, type: event.type, setlist };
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
      const { ministryId, type, setlist } = load(eventId);
      ctx.requireCapability(ministryId, 'manage_setlists');
      if (expectedVersion !== setlist.draftVersion) throw new ApiError('conflict', 'stale-draft');
      const db = ctx.db();
      const today = ctx.now().toISOString().slice(0, 10);
      const references = new Map<string, SetlistVersionReference>();
      for (const { song, versions } of db.songs) {
        for (const version of versions) {
          references.set(version.id, {
            songId: song.id,
            publishable: song.status === 'published' && version.status === 'published',
            originalKey: version.originalKey,
            permissions: permissionsOfVersion(db, version.id, today),
          });
        }
      }
      const error =
        checkMomentNames(type, draft.items) ??
        checkDraftItems(draft.items, setlist.draft, references);
      if (error) throw new ApiError('validation', error);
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
