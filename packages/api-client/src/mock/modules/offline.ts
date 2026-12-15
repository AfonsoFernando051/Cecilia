import { offlineValidUntil, seriesIdOf } from '@missa/domain';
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
      if (!event) throw new ApiError('not_found');
      ctx.requireMembership(event.ministryId);
      const revision = db.setlists.get(seriesIdOf(event))?.revisions.at(-1);
      if (!revision) throw new ApiError('not_found', 'not-published');

      const songs = db.songs.filter((s) => s.song.status !== 'removed');
      const versions = new Map(
        songs.flatMap(({ song, versions: list }) =>
          list.map(
            (version) =>
              [version.id, { version, songTitle: song.title, links: song.links }] as const,
          ),
        ),
      );
      const payloads: Record<string, string> = {};
      const items = revision.items.flatMap((item) => {
        const found = versions.get(item.songVersionId);
        if (!found) return [];
        const { version, songTitle, links } = found;
        payloads[version.id] = version.chordPro;
        return [
          {
            itemKey: item.itemKey,
            songVersionId: version.id,
            hash: mockHash(version.chordPro),
            songTitle,
            originalKey: version.originalKey,
            eventKey: item.eventKey,
            moment: item.moment,
            momentName: item.momentName,
            links,
          },
        ];
      });
      return copy({
        manifest: {
          eventId,
          eventTitle: event.title,
          revision: revision.number,
          validUntil: offlineValidUntil(ctx.now()).toISOString(),
          items,
        },
        payloads,
      });
    },
  };
}
