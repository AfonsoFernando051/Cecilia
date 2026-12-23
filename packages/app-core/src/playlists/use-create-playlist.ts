'use client';

import { queryKeys } from '@missa/api-client';
import type { Playlist } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../platform/services';

/** Cria uma playlist vazia; a recusa do servidor (nome, limite) fica em `failure`. */
export function useCreatePlaylist() {
  const api = useApi();
  const queryClient = useQueryClient();
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const create = async (name: string): Promise<Playlist | null> => {
    setPending(true);
    setFailure(null);
    try {
      const created = await api.playlists.create({ name });
      queryClient.setQueryData(queryKeys.playlist(created.id), created);
      await queryClient.invalidateQueries({ queryKey: queryKeys.playlists, exact: true });
      return created;
    } catch (caught) {
      setFailure(caught);
      return null;
    } finally {
      setPending(false);
    }
  };

  return { create, failure, pending };
}
