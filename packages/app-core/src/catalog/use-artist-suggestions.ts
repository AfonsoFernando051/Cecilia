'use client';

import { queryKeys, type ArtistSearchInput } from '@missa/api-client';
import { artistKey } from '@missa/domain';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

const SUGGESTION_LIMIT = 5;

/**
 * Os artistas já cadastrados que combinam com o que se digita no campo de artista (ADR-030).
 * Quem digita o nome completo não recebe sugestão: o nome já está certo.
 */
export function useArtistSuggestions(typed: string): string[] {
  const api = useApi();
  const input: ArtistSearchInput = { query: typed.trim(), page: 1, pageSize: SUGGESTION_LIMIT };
  const found = useQuery({
    queryKey: queryKeys.artists(input),
    queryFn: () => api.songs.artists(input),
    enabled: input.query !== '',
    placeholderData: keepPreviousData,
  });
  if (input.query === '') return [];
  const typedKey = artistKey(typed);
  return (found.data?.items ?? [])
    .map(({ name }) => name)
    .filter((name) => artistKey(name) !== typedKey);
}
