'use client';

/** As consultas da descoberta da Biblioteca: poucas, e só com dados que o acervo tem. */
import { queryKeys, type SongSearchInput } from '@missa/api-client';
import { LITURGICAL_MOMENTS, type LiturgicalMoment } from '@missa/domain';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

export const LIBRARY_SELECTION_SIZE = 5;
// O teto do servidor. Só a missa tem momento (BR23), então essa página diz quais têm música.
const MASS_PAGE_SIZE = 100;

function useSearchOptions() {
  const api = useApi();
  return (input: SongSearchInput) => ({
    queryKey: queryKeys.songs(input),
    queryFn: () => api.songs.search(input),
  });
}

/**
 * Os momentos da missa que têm música, na descoberta e nos resultados da Missa. A consulta é a
 * mesma nos dois lugares, então a segunda vez sai da memória.
 */
export function useMassMoments() {
  const options = useSearchOptions();
  const mass = useQuery(options({ query: '', theme: 'mass', page: 1, pageSize: MASS_PAGE_SIZE }));
  const listed = new Set(mass.data?.items.flatMap((song) => song.tags.moments));
  // Com mais músicas de missa do que cabem na página, confere um a um os que faltam.
  const incomplete = mass.data !== undefined && mass.data.total > mass.data.items.length;
  const unseen = incomplete ? LITURGICAL_MOMENTS.filter((moment) => !listed.has(moment)) : [];
  const probes = useQueries({
    queries: unseen.map((moment) =>
      options({ query: '', theme: 'mass', moment, page: 1, pageSize: 1 }),
    ),
  });
  const probed = new Set<LiturgicalMoment>(
    unseen.filter((_, index) => (probes[index]?.data?.total ?? 0) > 0),
  );
  return {
    mass,
    probes,
    moments: LITURGICAL_MOMENTS.filter((moment) => listed.has(moment) || probed.has(moment)),
  };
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
