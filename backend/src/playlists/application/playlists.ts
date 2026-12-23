import {
  appendPlaylistSong,
  isArrangement,
  type Arrangement,
  checkPlaylistSongs,
  PLAYLISTS_PER_ACCOUNT_MAX,
  playlistName,
  type Playlist,
  type PlaylistSong,
  type PlaylistSummary,
} from '@missa/domain';
import type { Clock } from '../../kernel/application/clock';
import { ApplicationError, requireFound } from '../../kernel/application/errors';
import type { Ids, Transactions } from '../../kernel/application/ports';
import type { PlaylistRepository, PublishedSongs, StoredPlaylist } from './ports';

export interface PlaylistsDependencies {
  readonly playlists: PlaylistRepository;
  readonly catalog: PublishedSongs;
  readonly ids: Ids;
  readonly clock: Clock;
  readonly transactions: Transactions;
}

export interface SavePlaylist {
  readonly name: string;
  readonly songIds: readonly string[];
  /** A revisão que a pessoa viu; se mudou, a gravação é recusada. */
  readonly revision: number;
}

const invalid = (code: string) => new ApplicationError('invalid', code);

/** Playlists pessoais (BR33, ADR-037): só a dona as lê ou muda. */
export class Playlists {
  constructor(private readonly deps: PlaylistsDependencies) {}

  async list(userId: string): Promise<PlaylistSummary[]> {
    const stored = await this.deps.playlists.listOf(userId);
    const current = await this.deps.catalog.current(stored.flatMap((p) => p.songIds));
    return stored.map((playlist) => ({
      id: playlist.id,
      name: playlist.name,
      revision: playlist.revision,
      songCount: playlist.songIds.filter((songId) => current.has(songId)).length,
      updatedAt: playlist.updatedAt,
    }));
  }

  async get(userId: string, playlistId: string): Promise<Playlist> {
    return this.view(requireFound(await this.deps.playlists.find(playlistId, userId)));
  }

  create(userId: string, rawName: string): Promise<Playlist> {
    const { playlists, ids, clock, transactions } = this.deps;
    return transactions.run(async () => {
      const name = this.validName(rawName);
      await playlists.lockOwner(userId);
      if ((await playlists.count(userId)) >= PLAYLISTS_PER_ACCOUNT_MAX) {
        throw invalid('playlist-limit');
      }
      const created = await playlists.insert(
        { id: ids.next(), ownerId: userId, name },
        clock.now(),
      );
      return this.view(created);
    });
  }

  save(userId: string, playlistId: string, input: SavePlaylist): Promise<Playlist> {
    const { playlists, clock, transactions } = this.deps;
    return transactions.run(async () => {
      const stored = requireFound(await playlists.find(playlistId, userId, 'write'));
      const name = this.validName(input.name);
      const songIds = this.validSongs(input.songIds);
      if (stored.revision !== input.revision)
        throw new ApplicationError('conflict', 'stale-playlist');
      await this.requirePublished(songIds);
      const unchanged =
        stored.name === name &&
        stored.songIds.length === songIds.length &&
        stored.songIds.every((songId, index) => songId === songIds[index]);
      if (unchanged) return this.view(stored);
      return this.view(
        await playlists.replace(
          playlistId,
          { name, songIds, arrangements: stored.arrangements },
          clock.now(),
        ),
      );
    });
  }

  addSong(
    userId: string,
    playlistId: string,
    songId: string,
    arrangement?: Arrangement,
    revision?: number,
  ): Promise<Playlist> {
    const { playlists, clock, transactions } = this.deps;
    return transactions.run(async () => {
      const stored = requireFound(await playlists.find(playlistId, userId, 'write'));
      if (revision !== undefined && revision !== stored.revision)
        throw new ApplicationError('conflict', 'stale-playlist');
      if (arrangement && !isArrangement(arrangement)) throw invalid('invalid-arrangement');
      await this.requirePublished([songId]);
      const appended = appendPlaylistSong(stored.songIds, songId);
      if (!appended.ok) throw invalid('too-many-songs');
      const previous = stored.arrangements?.[songId];
      if (
        appended.value === stored.songIds &&
        (!arrangement || (previous?.key === arrangement.key && previous.capo === arrangement.capo))
      )
        return this.view(stored);
      const arrangements = arrangement
        ? { ...stored.arrangements, [songId]: arrangement }
        : stored.arrangements;
      const saved = await playlists.replace(
        playlistId,
        { name: stored.name, songIds: appended.value, arrangements },
        clock.now(),
      );
      return this.view(saved);
    });
  }

  remove(userId: string, playlistId: string): Promise<void> {
    const { playlists, transactions } = this.deps;
    return transactions.run(async () => {
      requireFound(await playlists.find(playlistId, userId, 'write'));
      await playlists.delete(playlistId);
    });
  }

  /** Na eliminação da conta, depois do prazo (ADR-022). */
  eraseOf(userId: string): Promise<void> {
    return this.deps.playlists.deleteAllOf(userId);
  }

  private validName(raw: string): string {
    const name = playlistName(raw);
    if (!name.ok) throw invalid('invalid-playlist-name');
    return name.value;
  }

  private validSongs(songIds: readonly string[]): readonly string[] {
    const checked = checkPlaylistSongs(songIds);
    if (checked.ok) return checked.value;
    throw invalid(checked.error === 'duplicate' ? 'duplicate-song' : 'too-many-songs');
  }

  private async requirePublished(songIds: readonly string[]): Promise<void> {
    const current = await this.deps.catalog.current(songIds);
    if (songIds.some((songId) => !current.has(songId))) throw invalid('song-unavailable');
  }

  /** As músicas como estão publicadas hoje; as retiradas somem (BR12). */
  private async view(stored: StoredPlaylist): Promise<Playlist> {
    const current = await this.deps.catalog.current(stored.songIds);
    const songs = stored.songIds.flatMap((songId): PlaylistSong[] => {
      const found = current.get(songId);
      if (!found) return [];
      const arrangement = stored.arrangements?.[songId];
      return [arrangement ? { ...found, arrangement } : found];
    });
    return { id: stored.id, name: stored.name, revision: stored.revision, songs };
  }
}
