'use client';

import { queryKeys, type ArtistSearchInput, type SongSearchInput } from '@missa/api-client';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';
import type { LibraryFilters } from './library-filters';

export const LIBRARY_PAGE_SIZE = 10;
/** Em "Tudo", os primeiros artistas, acima das músicas; o resto fica em "Artistas". */
export const ARTIST_PREVIEW = 3;

/**
 * As músicas e os artistas da busca, com os totais de cada um para a escolha entre eles. A
 * página vale para o que está à vista: os artistas em "Artistas", as músicas nos outros.
 */
export function useLibraryResults({
  query,
  theme,
  moment,
  season,
  genre,
  page,
  searchIn,
}: LibraryFilters) {
  const api = useApi();
  const text = query.trim();
  const onArtists = searchIn === 'artists' && text !== '';
  const input: SongSearchInput = {
    query: text,
    // Em "Artistas", as músicas só dão o total para a escolha: a primeira página basta.
    page: onArtists ? 1 : page,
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
  });

  const artistSearch: ArtistSearchInput = onArtists
    ? { query: text, page, pageSize: LIBRARY_PAGE_SIZE }
    : { query: text, page: 1, pageSize: ARTIST_PREVIEW };
  const artists = useQuery({
    queryKey: queryKeys.artists(artistSearch),
    queryFn: () => api.songs.artists(artistSearch),
    enabled: text !== '',
    placeholderData: keepPreviousData,
  });

  const shown = onArtists ? artists : results;
  const total = shown.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / LIBRARY_PAGE_SIZE));
  return {
    results,
    artists: text === '' ? [] : (artists.data?.items ?? []),
    artistTotal: text === '' ? 0 : (artists.data?.total ?? 0),
    /** Os artistas ainda chegando, em "Artistas". */
    artistsPending: onArtists && artists.isPending,
    artistsError: artists.isError ? artists.error : null,
    retryArtists: () => void artists.refetch(),
    totalPages,
    // Um endereço antigo, ou o acervo que diminuiu, pode pedir uma página que já não existe.
    pastTheEnd: !shown.isPlaceholderData && total > 0 && page > totalPages,
  };
}
