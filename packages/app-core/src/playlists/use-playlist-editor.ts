'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import {
  movePlaylistSong,
  removePlaylistSong,
  type Arrangement,
  type Playlist,
} from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { useDownloads } from '../downloads/downloads';
import { useApi } from '../platform/services';
import { usePlaylist } from './use-playlists';

/**
 * Edição de uma playlist, que é sempre do servidor: cada ação grava na hora, com a revisão que
 * a tela mostra. Se outro aparelho mudou a playlist antes, nada é gravado, a tela recarrega e
 * `stale` avisa (BR33, ADR-037).
 */
export function usePlaylistEditor(playlistId: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  const downloads = useDownloads();
  const query = usePlaylist(playlistId);
  const [failure, setFailure] = useState<unknown>(null);
  const [stale, setStale] = useState(false);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const playlist = query.data;

  const store = (saved: Playlist) => {
    queryClient.setQueryData(queryKeys.playlist(playlistId), saved);
    void queryClient.invalidateQueries({ queryKey: queryKeys.offlinePlaylist(playlistId) });
    void queryClient.invalidateQueries({ queryKey: queryKeys.playlists, exact: true });
  };

  /** Uma ação por vez: um segundo toque enquanto grava usaria uma revisão já vencida. */
  const run = async (work: () => Promise<Playlist | undefined>): Promise<boolean> => {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    setFailure(null);
    setStale(false);
    try {
      const saved = await work();
      if (saved) store(saved);
      return true;
    } catch (caught) {
      if (isApiError(caught) && caught.kind === 'conflict') {
        setStale(true);
        await query.refetch();
      } else {
        setFailure(caught);
      }
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  };

  const save = (change: { name?: string; songIds?: readonly string[] }) =>
    playlist
      ? run(() =>
          api.playlists.save(playlistId, {
            name: change.name ?? playlist.name,
            songIds: change.songIds ?? playlist.songs.map((song) => song.songId),
            revision: playlist.revision,
          }),
        )
      : Promise.resolve(false);

  const songIds = () => playlist?.songs.map((song) => song.songId) ?? [];

  return {
    query,
    playlist,
    failure,
    stale,
    pending,
    rename: (name: string) => save({ name }),
    moveSong: (songId: string, offset: -1 | 1) =>
      save({ songIds: movePlaylistSong(songIds(), songId, offset) }),
    removeSong: (songId: string) => save({ songIds: removePlaylistSong(songIds(), songId) }),
    arrange: (songId: string, arrangement: Arrangement) =>
      run(() => api.playlists.addSong(playlistId, songId, arrangement, playlist?.revision)),
    addSong: (songId: string) => run(() => api.playlists.addSong(playlistId, songId)),
    /** Exclui no servidor e apaga a cópia deste aparelho, se houver (BR36). */
    delete: async (): Promise<boolean> => {
      const deleted = await run(async () => {
        await api.playlists.remove(playlistId);
        return undefined;
      });
      if (!deleted) return false;
      queryClient.removeQueries({ queryKey: queryKeys.playlist(playlistId) });
      void queryClient.invalidateQueries({ queryKey: queryKeys.playlists, exact: true });
      await downloads.remove(playlistId);
      return true;
    },
  };
}
