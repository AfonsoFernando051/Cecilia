import { offlineValidUntil, seriesIdOf, type SetlistItem } from '@missa/domain';
import { ApiError } from '../../errors';
import type { OfflineApi } from '../../ports';
import type { MockContext } from '../context';
import { copy, type MockDatabase } from '../database';
import { mockHash } from '../hash';

/**
 * Os itens que ainda podem ser entregues, com o ChordPro de cada versão: a música retirada sai
 * (BR12), como no servidor.
 */
export function deliverable(db: MockDatabase, setlistItems: readonly SetlistItem[]) {
  const songs = db.songs.filter((s) => s.song.status !== 'removed');
  const versions = new Map(
    songs.flatMap(({ song, versions: list }) =>
      list.map(
        (version) => [version.id, { version, songTitle: song.title, links: song.links }] as const,
      ),
    ),
  );
  const payloads: Record<string, string> = {};
  const items = setlistItems.flatMap((item) => {
    const found = versions.get(item.songVersionId);
    if (!found) return [];
    const { version, songTitle, links } = found;
    payloads[version.id] = version.chordPro;
    return [
      {
        itemKey: item.itemKey,
        songId: item.songId,
        songVersionId: version.id,
        hash: mockHash(version.chordPro),
        songTitle,
        originalKey: version.originalKey,
        ...(version.melody ? { melody: version.melody } : {}),
        eventKey: item.eventKey,
        ...(item.capo ? { capo: item.capo } : {}),
        moment: item.moment,
        momentName: item.momentName,
        links,
      },
    ];
  });
  return { items, payloads };
}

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

      const { items, payloads } = deliverable(db, revision.items);
      return copy({
        manifest: {
          eventId,
          eventTitle: event.title,
          revision: revision.number,
          validUntil: offlineValidUntil(ctx.now()).toISOString(),
          // O pacote offline não leva o ID da música.
          items: items.map(({ songId: _songId, ...item }) => item),
        },
        payloads,
      });
    },
  };
}
