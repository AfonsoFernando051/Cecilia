import { ApiError } from '../../errors';
import type { OfflineApi } from '../../ports';
import type { MockContext } from '../context';
import { copy } from '../database';
import { mockHash } from '../hash';

export function createOfflineApi(ctx: MockContext): OfflineApi {
  return {
    async manifest(eventId) {
      await ctx.simulate();
      const db = ctx.db();
      const event = db.events.find((e) => e.id === eventId);
      const revision = db.setlists.get(eventId)?.revisions.at(-1);
      if (!event) throw new ApiError('not_found');
      ctx.requireMembership(event.ministryId);
      if (!revision) throw new ApiError('not_found', 'not-published');

      const versions = new Map(
        db.songs
          .flatMap((s) => (s.song.status === 'removed' ? [] : s.versions))
          .map((v) => [v.id, v]),
      );
      const payloads: Record<string, string> = {};
      const items = revision.items.flatMap((item) => {
        const version = versions.get(item.songVersionId);
        if (!version) return [];
        payloads[version.id] = version.chordPro;
        return [
          { itemKey: item.itemKey, songVersionId: version.id, hash: mockHash(version.chordPro) },
        ];
      });
      return copy({ manifest: { eventId, revision: revision.number, items }, payloads });
    },
  };
}
