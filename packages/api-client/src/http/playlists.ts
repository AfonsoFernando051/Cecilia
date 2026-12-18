import type { Playlist, PlaylistSong, PlaylistSummary } from '@missa/domain';
import type { PlaylistsApi } from '../ports';
import { requester, type Send } from './http';
import { parsePackage } from './offline';
import { parseArrangement, integer, listOf, record, text } from './responses';

function parseSong(value: unknown): PlaylistSong {
  const song = record(value);
  return {
    songId: text(song.songId),
    songVersionId: text(song.songVersionId),
    title: text(song.title),
    artist: text(song.artist),
    originalKey: text(song.originalKey),
    ...(song.arrangement !== undefined && { arrangement: parseArrangement(song.arrangement) }),
  };
}

function parsePlaylist(value: unknown): Playlist {
  const playlist = record(value);
  return {
    id: text(playlist.id),
    name: text(playlist.name),
    revision: integer(playlist.revision),
    songs: listOf(parseSong)(playlist.songs),
  };
}

function parseSummary(value: unknown): PlaylistSummary {
  const summary = record(value);
  return {
    id: text(summary.id),
    name: text(summary.name),
    revision: integer(summary.revision),
    songCount: integer(summary.songCount),
    updatedAt: text(summary.updatedAt),
  };
}

const playlistPath = (playlistId: string) => `/playlists/${encodeURIComponent(playlistId)}`;

export function createHttpPlaylistsApi(send: Send): PlaylistsApi {
  const ask = requester(send);
  return {
    list: () => ask('/playlists', listOf(parseSummary)),
    get: (playlistId) => ask(playlistPath(playlistId), parsePlaylist),
    create: ({ name }) => ask('/playlists', parsePlaylist, { method: 'POST', body: { name } }, 201),
    save: (playlistId, { name, songIds, revision }) =>
      ask(playlistPath(playlistId), parsePlaylist, {
        method: 'PUT',
        body: { name, songIds, revision },
      }),
    addSong: (playlistId, songId, arrangement, revision) =>
      ask(`${playlistPath(playlistId)}/songs`, parsePlaylist, {
        method: 'POST',
        body: { songId, arrangement, revision },
      }),
    remove: (playlistId) =>
      ask(playlistPath(playlistId), () => undefined, { method: 'DELETE' }, 204),
    offlinePackage: (playlistId) =>
      ask(`${playlistPath(playlistId)}/offline-manifest`, parsePackage),
  };
}
