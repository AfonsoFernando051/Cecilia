/** A busca, os filtros e a página da Biblioteca, como vão no endereço. */
import { MAX_QUERY_LENGTH, onlyMassMarks, SEARCH_IN, type LibraryFilters } from '@missa/app-core';
import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS, SONG_THEMES } from '@missa/domain';

const known = <T extends string>(values: readonly T[], value: string | null): T | '' =>
  values.find((candidate) => candidate === value) ?? '';

export function parseLibraryFilters(params: Pick<URLSearchParams, 'get'>): LibraryFilters {
  const page = Number(params.get('page'));
  const query = (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH);
  return onlyMassMarks({
    query,
    theme: known(SONG_THEMES, params.get('theme')),
    moment: known(LITURGICAL_MOMENTS, params.get('moment')),
    season: known(LITURGICAL_SEASONS, params.get('season')),
    page: Number.isInteger(page) && page > 1 ? page : 1,
    all: params.get('view') === 'all',
    // Sem texto não há artista: a escolha só vale com busca.
    searchIn: query.trim() ? known(SEARCH_IN, params.get('in')) || 'all' : 'all',
  });
}

export function libraryHref({
  query,
  theme,
  moment,
  season,
  page,
  all,
  searchIn,
}: LibraryFilters): string {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (query && searchIn !== 'all') params.set('in', searchIn);
  if (theme) params.set('theme', theme);
  if (moment) params.set('moment', moment);
  if (season) params.set('season', season);
  if (page > 1) params.set('page', String(page));
  if (all) params.set('view', 'all');
  const search = params.toString();
  return search ? `/songs?${search}` : '/songs';
}
