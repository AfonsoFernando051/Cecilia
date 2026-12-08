import { offlineValidUntil } from '@missa/domain';
import { ApiError } from '../../errors';
import type { OfflineApi } from '../../ports';
import type { MockContext } from '../context';
import { copy, permissionsOfVersion } from '../database';
import { mockHash } from '../hash';

export function createOfflineApi(ctx: MockContext): OfflineApi {
  return {
    async manifest(eventId, purpose = 'read') {
      await ctx.simulate();
      const db = ctx.db();
      const event = db.events.find((e) => e.id === eventId);
      const revision = db.setlists.get(eventId)?.revisions.at(-1);
      if (!event) throw new ApiError('not_found');
      ctx.requireMembership(event.ministryId);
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
      // Só o prazo das músicas que podem ficar no aparelho limita a validade da cópia.
      const grantExpiries: (string | null)[] = [];
      const today = ctx.now().toISOString().slice(0, 10);
      const items = revision.items.flatMap((item) => {
        const found = versions.get(item.songVersionId);
        if (!found) return [];
        const { version, songTitle, links } = found;
        // Guardar no aparelho exige a cópia offline concedida e em vigor (ADR-014).
        const storable = permissionsOfVersion(db, version.id, today).offline;
        if (purpose === 'download' && !storable) return [];
        payloads[version.id] = version.chordPro;
        if (storable) grantExpiries.push(db.rights.get(version.id)?.expiresOn ?? null);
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
          validUntil: offlineValidUntil(ctx.now(), grantExpiries).toISOString(),
          items,
        },
        payloads,
      });
    },
  };
}
