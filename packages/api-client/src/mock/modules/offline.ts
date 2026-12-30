import {
  offlineValidUntil,
  seriesIdOf,
  type RosterFunction,
  type SetlistItem,
} from '@missa/domain';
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

/** O lembrete particular da conta nesta música; ausente quando não há (BR71). */
export function personalNote(db: MockDatabase, userId: string, songId: string) {
  const text = db.songNotes.get(userId)?.get(songId);
  return text === undefined ? {} : { personalNote: text };
}

/** O que a pessoa faz na escala do evento, em qualquer data em que não disse que não vai. */
function functionsInSeries(db: MockDatabase, userId: string, seriesId: string): RosterFunction[] {
  const own = db.events
    .filter((event) => seriesIdOf(event) === seriesId)
    .flatMap((event) => db.rosters.get(event.id) ?? [])
    .filter((entry) => entry.userId === userId && entry.answer !== 'not_going')
    .flatMap((entry) => entry.functions);
  return [...new Set(own)];
}

export function createOfflineApi(ctx: MockContext): OfflineApi {
  return {
    async manifest(eventId) {
      await ctx.simulate();
      const db = ctx.db();
      const event = db.events.find((e) => e.id === eventId);
      if (!event) throw new ApiError('not_found');
      ctx.requireEventReader(event);
      const revision = db.setlists.get(seriesIdOf(event))?.revisions.at(-1);
      if (!revision) throw new ApiError('not_found', 'not-published');

      const { items, payloads } = deliverable(db, revision.items);
      const userId = ctx.requireUser().id;
      const ownFunctions = functionsInSeries(db, userId, seriesIdOf(event));
      const notes = new Map(revision.items.map((item) => [item.itemKey, item.notes ?? []]));
      return copy({
        manifest: {
          eventId,
          eventTitle: event.title,
          revision: revision.number,
          validUntil: offlineValidUntil(ctx.now()).toISOString(),
          ...(ownFunctions.length > 0 ? { ownFunctions } : {}),
          // As da equipe não saem por link: só o pacote do evento as leva (BR70).
          items: items.map((item) => {
            const team = notes.get(item.itemKey) ?? [];
            return {
              ...item,
              ...(team.length > 0 ? { notes: team } : {}),
              ...personalNote(db, userId, item.songId),
            };
          }),
        },
        payloads,
      });
    },
  };
}
