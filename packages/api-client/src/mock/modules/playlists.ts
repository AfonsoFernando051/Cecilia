import {
  appendPlaylistSong,
  checkPlaylistSongs,
  offlineValidUntil,
  PLAYLISTS_PER_ACCOUNT_MAX,
  playlistItemKey,
  playlistName,
  type Playlist,
  type PlaylistSong,
} from '@missa/domain';
import { ApiError } from '../../errors';
import type { PlaylistsApi } from '../../ports';
import type { MockContext } from '../context';
import { copy, type StoredPlaylist } from '../database';
import { mockHash } from '../hash';

const refuse = (code: string) => new ApiError('validation', code);

/** Playlists pessoais em memória, com as mesmas regras e recusas do servidor (BR31, ADR-037). */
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
  ): Map<string, PlaylistSong & { chordPro: string }> =>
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
      return [{ songId, songVersionId, title, artist, originalKey }];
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
    async addSong(playlistId, songId) {
      await ctx.simulate();
      const stored = own(playlistId);
      requirePublished([songId]);
      const appended = appendPlaylistSong(stored.songIds, songId);
      if (!appended.ok) throw refuse('too-many-songs');
      if (appended.value !== stored.songIds) replace(stored, stored.name, appended.value);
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
      const payloads: Record<string, string> = {};
      const items = stored.songIds.flatMap((songId) => {
        const found = current.get(songId);
        if (!found) return [];
        payloads[found.songVersionId] = found.chordPro;
        return [
          {
            itemKey: playlistItemKey(stored.id, songId),
            songVersionId: found.songVersionId,
            hash: mockHash(found.chordPro),
            songTitle: found.title,
            originalKey: found.originalKey,
            eventKey: found.originalKey,
            moment: null,
            momentName: null,
            links: ctx.db().songs.find(({ song }) => song.id === songId)?.song.links ?? {
              youtube: null,
              spotify: null,
            },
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
