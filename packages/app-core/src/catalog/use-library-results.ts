'use client';

import { queryKeys, type ArtistSearchInput, type SongSearchInput } from '@missa/api-client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';
import type { LibraryFilters } from './library-filters';

export const LIBRARY_PAGE_SIZE = 10;
const ARTIST_LIMIT = 5;

/** As músicas da página pedida e, para quem busca por um nome, os artistas que combinam. */
export function useLibraryResults({ query, theme, moment, season, page }: LibraryFilters) {
  const api = useApi();
  const input: SongSearchInput = {
    query: query.trim(),
    page,
    pageSize: LIBRARY_PAGE_SIZE,
    ...(moment ? { moment } : {}),
    ...(season ? { season } : {}),
    ...(theme ? { theme } : {}),
  };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
  });
  const totalPages = Math.max(1, Math.ceil((results.data?.total ?? 0) / LIBRARY_PAGE_SIZE));

  const artistSearch: ArtistSearchInput = { query: input.query, page: 1, pageSize: ARTIST_LIMIT };
  const artists = useQuery({
    queryKey: queryKeys.artists(artistSearch),
    queryFn: () => api.songs.artists(artistSearch),
    enabled: artistSearch.query !== '',
    placeholderData: keepPreviousData,
  });

  return {
    results,
    artists: artistSearch.query === '' ? [] : (artists.data?.items ?? []),
    totalPages,
    // Um endereço antigo, ou o acervo que diminuiu, pode pedir uma página que já não existe.
    pastTheEnd: !results.isPlaceholderData && (results.data?.total ?? 0) > 0 && page > totalPages,
  };
}
