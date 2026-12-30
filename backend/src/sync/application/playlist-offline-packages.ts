import { offlineValidUntil, playlistItemKey } from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import type { OfflinePackage } from './offline-packages';
import { personalNoteOf } from './personal-note';
import type { CatalogContents, ContentDigest, OwnPlaylists, OwnSongNotes } from './ports';

export interface PlaylistOfflinePackagesDependencies {
  readonly playlists: OwnPlaylists;
  readonly catalog: CatalogContents;
  readonly songNotes: OwnSongNotes;
  readonly digest: ContentDigest;
  readonly clock: Clock;
}

/**
 * O pacote de uma playlist para uso sem rede (BR36, ADR-037): o mesmo formato do repertório de
 * um evento, com `kind: 'playlist'`, o id e o nome da playlist onde o evento tem os seus.
 */
export class PlaylistOfflinePackages {
  constructor(private readonly deps: PlaylistOfflinePackagesDependencies) {}

  async of(userId: string, playlistId: string): Promise<OfflinePackage> {
    const { playlists, catalog, songNotes, digest, clock } = this.deps;
    const playlist = await playlists.get(userId, playlistId);
    const contents = await catalog.contents(playlist.songs.map((song) => song.songVersionId));
    const ownNote = personalNoteOf(await songNotes.listOf(userId));
    const payloads: Record<string, string> = {};
    const items = playlist.songs.flatMap((song) => {
      const content = contents.get(song.songVersionId);
      if (!content) return [];
      payloads[song.songVersionId] = content.chordPro;
      return [
        {
          itemKey: playlistItemKey(playlist.id, song.songId),
          songId: song.songId,
          songVersionId: song.songVersionId,
          hash: digest.sha256Hex(content.chordPro),
          songTitle: content.songTitle,
          originalKey: content.originalKey,
          ...(content.melody ? { melody: content.melody } : {}),
          eventKey: song.arrangement?.key ?? content.originalKey,
          ...(song.arrangement && { capo: song.arrangement.capo }),
          moment: null,
          momentName: null,
          links: content.links,
          ...ownNote(song.songId),
        },
      ];
    });
    return {
      manifest: {
        kind: 'playlist',
        eventId: playlist.id,
        eventTitle: playlist.name,
        revision: playlist.revision,
        validUntil: offlineValidUntil(clock.now()).toISOString(),
        items,
      },
      payloads,
    };
  }
}
