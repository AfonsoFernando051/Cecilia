'use client';

import { queryKeys, type SongListing } from '@missa/api-client';
import {
  artistKey,
  cleanArtistNames,
  isSameTitle,
  SONG_GENRES,
  type SongGenre,
} from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { TYPING_PAUSE_MS } from '../catalog/use-search-draft';
import { useApi } from '../platform/services';

const SEARCHED_SONGS = 50;

/** O texto depois de uma pausa na digitação, para não consultar a cada letra. */
function useSettled(text: string): string {
  const [settled, setSettled] = useState(text);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(text), TYPING_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [text]);
  return settled;
}

/** As músicas da Biblioteca com o mesmo título: a importada talvez seja versão de uma delas. */
export function useSameTitleSongs(title: string): readonly SongListing[] {
  const api = useApi();
  const input = { query: useSettled(title.trim()), page: 1, pageSize: SEARCHED_SONGS };
  const found = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    enabled: input.query !== '',
  });
  return (found.data?.items ?? []).filter((song) => isSameTitle(song, title));
}

/** Os gêneros que as outras músicas do primeiro artista já têm na Biblioteca (BR83). */
export function useArtistGenres(
  artists: readonly string[],
  enabled: boolean,
): readonly SongGenre[] {
  const api = useApi();
  const artist = useSettled(cleanArtistNames(artists)[0] ?? '');
  const input = {
    query: artist,
    theme: 'fellowship',
    page: 1,
    pageSize: SEARCHED_SONGS,
  } as const;
  const found = useQuery({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
    enabled: enabled && artist !== '',
  });
  const genres = new Set(
    (found.data?.items ?? [])
      .filter((song) => song.artists.some(({ name }) => artistKey(name) === artistKey(artist)))
      .flatMap((song) => song.tags.genres),
  );
  return SONG_GENRES.filter((genre) => genres.has(genre));
}
