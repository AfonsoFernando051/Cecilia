import { associate, type GroupMember, type VersionChoice, type VersionOf } from '@missa/domain';
import { ApiError } from '../../errors';
import type { OtherVersion } from '../../ports';
import type { MockContext } from '../context';

/** As mesmas regras do servidor para os grupos de versões (BR58). */
export function createSongGroups(ctx: MockContext) {
  const songs = () => ctx.db().songs;
  const mainIdOf = (songId: string) => ctx.db().mainSongIds.get(songId) ?? null;
  const members = (): GroupMember[] =>
    songs().map(({ song }) => ({ id: song.id, mainId: mainIdOf(song.id) }));

  /** A principal é lida na hora: o título muda, e a retirada some de quem a citava. */
  const versionOf = (songId: string): VersionOf | null => {
    const kind = ctx.db().versionKinds.get(songId);
    if (!kind) return null;
    const main = songs().find(({ song }) => song.id === mainIdOf(songId))?.song;
    return {
      kind,
      main:
        main?.status === 'published'
          ? { id: main.id, title: main.title, artist: main.artist }
          : null,
    };
  };

  const otherVersions = (songId: string): OtherVersion[] => {
    const group = mainIdOf(songId) ?? songId;
    return songs()
      .filter(
        ({ song }) =>
          song.id !== songId &&
          song.status === 'published' &&
          (mainIdOf(song.id) ?? song.id) === group,
      )
      .map(({ song, versions }) => ({
        songId: song.id,
        title: song.title,
        artist: song.artist,
        principal: mainIdOf(song.id) === null,
        kind: ctx.db().versionKinds.get(song.id) ?? ('complete' as const),
        originalKey:
          versions.filter(({ status }) => status === 'published').at(-1)?.originalKey ?? '',
      }))
      .sort(
        (a, b) =>
          Number(b.principal) - Number(a.principal) ||
          a.artist.localeCompare(b.artist) ||
          a.songId.localeCompare(b.songId),
      );
  };

  const requirePublished = (songId: string) => {
    if (songs().find(({ song }) => song.id === songId)?.song.status !== 'published') {
      throw new ApiError('validation', 'main-not-published');
    }
  };

  const assign = (songId: string, choice: VersionChoice | null) => {
    if (choice) requirePublished(choice.songId);
    const changes = associate(members(), songId, choice);
    if (!changes.ok) throw new ApiError('validation', changes.error);
    const { mainSongIds, versionKinds } = ctx.db();
    for (const change of changes.value) {
      if (change.main) {
        mainSongIds.set(change.songId, change.main.id);
        if (change.main.kind) versionKinds.set(change.songId, change.main.kind);
      } else {
        mainSongIds.delete(change.songId);
        versionKinds.delete(change.songId);
      }
    }
  };

  return {
    versionOf,
    otherVersions,
    requirePublished,
    assign,
    /** A música como a API a entrega, com a principal dela. */
    describe<Song extends { readonly id: string }>(song: Song): Song & { versionOf?: VersionOf } {
      const found = versionOf(song.id);
      return found ? { ...song, versionOf: found } : song;
    },
  };
}
