'use client';

import { queryKeys, type SharedSetlistDto } from '@missa/api-client';
import { sharedSetlistPlaylist, type Playlist } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';

/**
 * Guarda as músicas do repertório compartilhado numa playlist nova da conta (BR40, BR33):
 * cada música uma vez, na ordem, com o nome do evento. Depois disso as duas seguem separadas.
 */
export function useSaveSharedAsPlaylist() {
  const api = useApi();
  const t = useMessages();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const save = async (shared: SharedSetlistDto): Promise<Playlist | null> => {
    setPending(true);
    setFailure(null);
    const { name, songIds } = sharedSetlistPlaylist(
      shared.event.title,
      shared.items,
      t.sharedSetlist.playlistFallbackName,
    );
    try {
      const created = await api.playlists.create({ name });
      const saved = await filled(created, songIds);
      queryClient.setQueryData(queryKeys.playlist(saved.id), saved);
      await queryClient.invalidateQueries({ queryKey: queryKeys.playlists, exact: true });
      return saved;
    } catch (caught) {
      setFailure(caught);
      return null;
    } finally {
      setPending(false);
    }
  };

  /** Uma playlist vazia que sobrou de uma recusa não serve a ninguém: sai junto. */
  const filled = async (created: Playlist, songIds: readonly string[]) => {
    try {
      return await api.playlists.save(created.id, {
        name: created.name,
        songIds,
        revision: created.revision,
      });
    } catch (caught) {
      await api.playlists.remove(created.id).catch(() => undefined);
      throw caught;
    }
  };

  return { save, failure, pending };
}
