'use client';

import { queryKeys } from '@missa/api-client';
import type { Playlist } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../platform/services';
import { usePlaylists } from './use-playlists';

/**
 * Acrescentar uma música da Biblioteca a uma playlist, ou a uma nova (BR33). Acrescentar uma
 * música que já está na playlist não muda nada.
 */
export function useAddToPlaylist(songId: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  const playlists = usePlaylists();
  const [addedTo, setAddedTo] = useState<string | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const run = async (work: () => Promise<Playlist>) => {
    setPending(true);
    setFailure(null);
    setAddedTo(null);
    try {
      const saved = await work();
      queryClient.setQueryData(queryKeys.playlist(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: queryKeys.playlists, exact: true });
      setAddedTo(saved.name);
    } catch (caught) {
      setFailure(caught);
    } finally {
      setPending(false);
    }
  };

  return {
    playlists,
    addedTo,
    failure,
    pending,
    addTo: (playlistId: string) => run(() => api.playlists.addSong(playlistId, songId)),
    createAndAdd: (name: string) =>
      run(async () => {
        const created = await api.playlists.create({ name });
        // A playlist nova já existe, mesmo que a música seja recusada: a lista a mostra.
        await queryClient.invalidateQueries({ queryKey: queryKeys.playlists, exact: true });
        return api.playlists.addSong(created.id, songId);
      }),
  };
}
