'use client';

import { queryKeys } from '@missa/api-client';
import { keepMassOnlyTags, type SongTagging } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../platform/services';

/** Momentos, tempos e categorias de uma música, corrigidos pela moderação (BR21). */
export function useSongTagsEditor(songId: string, current: SongTagging) {
  const api = useApi();
  const queryClient = useQueryClient();
  const [tags, setTags] = useState<SongTagging>({
    moments: current.moments,
    seasons: current.seasons,
    themes: current.themes,
  });
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);

  const change = (next: Partial<SongTagging>) => {
    setSaved(false);
    setTags((marked) => keepMassOnlyTags({ ...marked, ...next }));
  };

  const save = async () => {
    setSaved(false);
    setFailure(null);
    setPending(true);
    try {
      await api.moderation.setSongTags(songId, tags);
      // Busca e sugestões dependem das marcas, além da própria música e da moderação.
      await Promise.all(
        [queryKeys.song(songId), queryKeys.moderation, ['songs'], ['liturgy', 'suggestions']].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      );
      setSaved(true);
    } catch (caught) {
      setFailure(caught);
    } finally {
      setPending(false);
    }
  };

  return { tags, failure, pending, saved, change, save };
}
