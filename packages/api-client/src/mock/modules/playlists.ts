import {
  isArrangement,
  appendPlaylistSong,
  checkPlaylistSongs,
  offlineValidUntil,
  PLAYLISTS_PER_ACCOUNT_MAX,
  playlistItemKey,
  playlistName,
  type MelodyRange,
  type Playlist,
  type PlaylistSong,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { PlaylistsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy, type StoredPlaylist } from '../database';
import { mockHash } from '../hash';
import { personalNote } from './offline';

const refuse = (code: string) => new ApiError('validation', code);

/** Playlists pessoais em memória, com as mesmas regras e recusas do servidor (BR33, ADR-037). */
export function createPlaylistsApi(ctx: MockContext): PlaylistsApi {
  const own = (playlistId: string): StoredPlaylist => {
    const user = ctx.requireUser();
    const found = ctx.db().playlists.find((p) => p.id === playlistId && p.ownerId === user.id);
    if (!found) throw new ApiError('not_found');
    return found;
  };

  /** A versão publicada mais recente de cada música publicada. */
  const published = (
    songIds: readonly string[],
  ): Map<string, PlaylistSong & { chordPro: string; melody: MelodyRange | undefined }> =>
    new Map(
      ctx
        .db()
        .songs.filter(({ song }) => songIds.includes(song.id) && song.status === 'published')
        .flatMap(({ song, versions }) => {
          const current = versions.filter((version) => version.status === 'published').at(-1);
          if (!current) return [];
          return [
            [
              song.id,
              {
                songId: song.id,
                songVersionId: current.id,
                title: song.title,
                artist: song.artist,
                originalKey: current.originalKey,
                melody: current.melody,
                chordPro: current.chordPro,
              },
            ] as const,
          ];
        }),
    );

  const view = (stored: StoredPlaylist): Playlist => {
    const current = published(stored.songIds);
    const songs = stored.songIds.flatMap((id) => {
      const found = current.get(id);
      if (!found) return [];
      const { songId, songVersionId, title, artist, originalKey } = found;
      const arrangement = stored.arrangements?.[id];
      return [
        { songId, songVersionId, title, artist, originalKey, ...(arrangement && { arrangement }) },
      ];
    });
    return copy({ id: stored.id, name: stored.name, revision: stored.revision, songs });
  };

  const requirePublished = (songIds: readonly string[]) => {
    const current = published(songIds);
    if (songIds.some((songId) => !current.has(songId))) throw refuse('song-unavailable');
  };

  const validName = (raw: string) => {
    const name = playlistName(raw);
    if (!name.ok) throw refuse('invalid-playlist-name');
    return name.value;
  };

  const replace = (stored: StoredPlaylist, name: string, songIds: readonly string[]) => {
    if (stored.arrangements)
      stored.arrangements = Object.fromEntries(
        Object.entries(stored.arrangements).filter(([id]) => songIds.includes(id)),
      );
    stored.name = name;
    stored.songIds = [...songIds];
    stored.revision += 1;
    stored.updatedAt = ctx.now().toISOString();
  };

  return {
    async list() {
      await ctx.simulate();
      const user = ctx.requireUser();
      return copy(
        ctx
          .db()
          .playlists.filter((p) => p.ownerId === user.id)
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .map((p) => ({
            id: p.id,
            name: p.name,
            revision: p.revision,
            songCount: published(p.songIds).size,
            updatedAt: p.updatedAt,
          })),
      );
    },
    async get(playlistId) {
      await ctx.simulate();
      return view(own(playlistId));
    },
    async create({ name }) {
      await ctx.simulate();
      const user = ctx.requireUser();
      const valid = validName(name);
      const db = ctx.db();
      if (db.playlists.filter((p) => p.ownerId === user.id).length >= PLAYLISTS_PER_ACCOUNT_MAX) {
        throw refuse('playlist-limit');
      }
      const stored: StoredPlaylist = {
        id: ctx.createId('playlist'),
        ownerId: user.id,
        name: valid,
        revision: 1,
        songIds: [],
        updatedAt: ctx.now().toISOString(),
      };
      db.playlists.push(stored);
      return view(stored);
    },
    async save(playlistId, input) {
      await ctx.simulate();
      const stored = own(playlistId);
      const name = validName(input.name);
      const checked = checkPlaylistSongs(input.songIds);
      if (!checked.ok)
        throw refuse(checked.error === 'duplicate' ? 'duplicate-song' : 'too-many-songs');
      if (stored.revision !== input.revision) throw new ApiError('conflict', 'stale-playlist');
      requirePublished(checked.value);
      const same =
        stored.name === name &&
        stored.songIds.length === checked.value.length &&
        stored.songIds.every((songId, index) => songId === checked.value[index]);
      if (!same) replace(stored, name, checked.value);
      return view(stored);
    },
    async addSong(playlistId, songId, arrangement, revision) {
      await ctx.simulate();
      const stored = own(playlistId);
      if (revision !== undefined && revision !== stored.revision)
        throw new ApiError('conflict', 'stale-playlist');
      if (arrangement && !isArrangement(arrangement)) throw refuse('invalid-arrangement');
      requirePublished([songId]);
      const appended = appendPlaylistSong(stored.songIds, songId);
      if (!appended.ok) throw refuse('too-many-songs');
      const previous = stored.arrangements?.[songId];
      if (
        appended.value !== stored.songIds ||
        (arrangement && (previous?.key !== arrangement.key || previous.capo !== arrangement.capo))
      ) {
        if (arrangement)
          stored.arrangements = { ...stored.arrangements, [songId]: { ...arrangement } };
        replace(stored, stored.name, appended.value);
      }
      return view(stored);
    },
    async remove(playlistId) {
      await ctx.simulate();
      const stored = own(playlistId);
      const db = ctx.db();
      db.playlists = db.playlists.filter((p) => p !== stored);
    },
    async offlinePackage(playlistId) {
      await ctx.simulate();
      const stored = own(playlistId);
      const current = published(stored.songIds);
      const db = ctx.db();
      const payloads: Record<string, string> = {};
      const items = stored.songIds.flatMap((songId) => {
        const found = current.get(songId);
        if (!found) return [];
        payloads[found.songVersionId] = found.chordPro;
        return [
          {
            itemKey: playlistItemKey(stored.id, songId),
            songId,
            songVersionId: found.songVersionId,
            hash: mockHash(found.chordPro),
            songTitle: found.title,
            originalKey: found.originalKey,
            ...(found.melody ? { melody: found.melody } : {}),
            eventKey: stored.arrangements?.[songId]?.key ?? found.originalKey,
            ...(stored.arrangements?.[songId] && { capo: stored.arrangements[songId].capo }),
            moment: null,
            momentName: null,
            links: ctx.db().songs.find(({ song }) => song.id === songId)?.song.links ?? {
              youtube: null,
              spotify: null,
            },
            ...personalNote(db, ctx.requireUser().id, songId),
          },
        ];
      });
      return copy({
        manifest: {
          kind: 'playlist' as const,
          eventId: stored.id,
          eventTitle: stored.name,
          revision: stored.revision,
          validUntil: offlineValidUntil(ctx.now()).toISOString(),
          items,
        },
        payloads,
      });
    },
  };
}
