'use client';

import { queryKeys, type SongSearchInput } from '@missa/api-client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';
import type { LibraryFilters } from './library-filters';
import { LIBRARY_PAGE_SIZE } from './use-library-results';

/** Um artista e as suas músicas publicadas, com a busca e os filtros da Biblioteca (RF06). */
export function useArtistSongs(
  artistId: string,
  { query, theme, moment, season, genre, page }: LibraryFilters,
) {
  const api = useApi();
  const artist = useQuery({
    queryKey: queryKeys.artist(artistId),
    queryFn: () => api.songs.artist(artistId),
  });
  const input: SongSearchInput = {
    query: query.trim(),
    artistId,
    page,
    pageSize: LIBRARY_PAGE_SIZE,
    ...(moment ? { moment } : {}),
    ...(season ? { season } : {}),
    ...(genre ? { genre } : {}),
    ...(theme ? { theme } : {}),
  };
  const results = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    placeholderData: keepPreviousData,
    enabled: artist.isSuccess,
  });
  const total = results.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIBRARY_PAGE_SIZE));
  return {
    artist,
    results,
    totalPages,
    // Um endereço antigo, ou o acervo que diminuiu, pode pedir uma página que já não existe.
    pastTheEnd: !results.isPlaceholderData && total > 0 && page > totalPages,
  };
}
