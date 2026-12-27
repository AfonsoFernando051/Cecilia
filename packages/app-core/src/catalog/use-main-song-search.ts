'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../platform/services';
import { useSearchDraft } from './use-search-draft';

const RESULTS = 8;

/** Procura na Biblioteca a música principal de uma versão, a partir do título já digitado (BR58). */
export function useMainSongSearch(title: string, exceptSongId?: string) {
  const api = useApi();
  const [query, setQuery] = useState(title.trim());
  const { draft, change, submit } = useSearchDraft(query, (typed) => setQuery(typed.trim()));
  // Uma a mais, porque a própria música pode vir na lista e sai dela.
  const input = { query, page: 1, pageSize: RESULTS + 1 };
  const found = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    enabled: query !== '',
  });
  const songs = (found.data?.items ?? []).filter(({ id }) => id !== exceptSongId).slice(0, RESULTS);
  return { text: draft, change, submit, songs, found };
}
