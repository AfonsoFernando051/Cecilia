'use client';

/** As consultas da descoberta da Biblioteca: poucas, e só com dados que o acervo tem. */
import { queryKeys, type SongSearchInput } from '@missa/api-client';
import {
  LITURGICAL_MOMENTS,
  SONG_GENRES,
  type LiturgicalMoment,
  type SongGenre,
  type SongTags,
  type SongTheme,
} from '@missa/domain';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

export const LIBRARY_SELECTION_SIZE = 5;
// O teto do servidor. Só a missa tem momento (BR23), e só Resenha/Fraternidade tem gênero (BR83):
// a página da categoria diz quais têm música.
const CATEGORY_PAGE_SIZE = 100;

function useSearchOptions() {
  const api = useApi();
  return (input: SongSearchInput) => ({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
  });
}

interface CategoryMarks<Mark extends string> {
  readonly theme: SongTheme;
  /** Todas as marcas da categoria, na ordem em que os apps as mostram. */
  readonly all: readonly Mark[];
  readonly marksOf: (tags: SongTags) => readonly Mark[];
  readonly filterBy: (mark: Mark) => Partial<SongSearchInput>;
}

/** Das marcas que só uma categoria tem, as que têm música. */
function useMarksWithSongs<Mark extends string>({
  theme,
  all,
  marksOf,
  filterBy,
}: CategoryMarks<Mark>) {
  const options = useSearchOptions();
  const songs = useQuery(options({ query: '', theme, page: 1, pageSize: CATEGORY_PAGE_SIZE }));
  const listed = new Set(songs.data?.items.flatMap((song) => marksOf(song.tags)));
  // Com mais músicas do que cabem na página, confere uma a uma as marcas que faltam.
  const incomplete = songs.data !== undefined && songs.data.total > songs.data.items.length;
  const unseen = incomplete ? all.filter((mark) => !listed.has(mark)) : [];
  const probes = useQueries({
    queries: unseen.map((mark) =>
      options({ query: '', theme, ...filterBy(mark), page: 1, pageSize: 1 }),
    ),
  });
  const probed = new Set<Mark>(unseen.filter((_, index) => (probes[index]?.data?.total ?? 0) > 0));
  return { songs, probes, marks: all.filter((mark) => listed.has(mark) || probed.has(mark)) };
}

/**
 * Os momentos da missa que têm música, na descoberta e nos resultados da Missa. A consulta é a
 * mesma nos dois lugares, então a segunda vez sai da memória.
 */
export function useMassMoments() {
  const { songs, probes, marks } = useMarksWithSongs<LiturgicalMoment>({
    theme: 'mass',
    all: LITURGICAL_MOMENTS,
    marksOf: (tags) => tags.moments,
    filterBy: (moment) => ({ moment }),
  });
  return { mass: songs, probes, moments: marks };
}

/** Os gêneros de Resenha/Fraternidade que têm música (BR83). */
export function useFellowshipGenres(): readonly SongGenre[] {
  return useMarksWithSongs<SongGenre>({
    theme: 'fellowship',
    all: SONG_GENRES,
    marksOf: (tags) => tags.genres,
    filterBy: (genre) => ({ genre }),
  }).marks;
}

/** Os momentos com música, as seleções de Missa e de Adoração e o tamanho do acervo. */
export function useLibraryDiscovery() {
  const options = useSearchOptions();
  const { mass, probes, moments } = useMassMoments();
  const adoration = useQuery(
    options({ query: '', theme: 'adoration', page: 1, pageSize: LIBRARY_SELECTION_SIZE }),
  );
  const catalog = useQuery(options({ query: '', page: 1, pageSize: 1 }));

  const main = [mass, adoration, catalog];
  return {
    mass: mass.data,
    adoration: adoration.data,
    total: catalog.data?.total,
    moments,
    isPending: main.some((query) => query.isPending),
    error: [...main, ...probes].find((query) => query.isError)?.error,
    retry: () => [...main, ...probes].forEach((query) => void query.refetch()),
  };
}
