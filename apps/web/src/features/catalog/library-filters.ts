/** A busca, os filtros e a página da Biblioteca, como vão no endereço. */
import { MAX_QUERY_LENGTH, onlyThemeMarks, SEARCH_IN, type LibraryFilters } from '@missa/app-core';
import { LITURGICAL_MOMENTS, LITURGICAL_SEASONS, SONG_GENRES, SONG_THEMES } from '@missa/domain';

const known = <T extends string>(values: readonly T[], value: string | null): T | '' =>
  values.find((candidate) => candidate === value) ?? '';

export function parseLibraryFilters(params: Pick<URLSearchParams, 'get'>): LibraryFilters {
  const page = Number(params.get('page'));
  const query = (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH);
  return onlyThemeMarks({
    query,
    theme: known(SONG_THEMES, params.get('theme')),
    moment: known(LITURGICAL_MOMENTS, params.get('moment')),
    season: known(LITURGICAL_SEASONS, params.get('season')),
    genre: known(SONG_GENRES, params.get('genre')),
    page: Number.isInteger(page) && page > 1 ? page : 1,
    all: params.get('view') === 'all',
    // Sem texto não há artista: a escolha só vale com busca.
    searchIn: query.trim() ? known(SEARCH_IN, params.get('in')) || 'all' : 'all',
  });
}

/** A busca, os filtros e a página, como parâmetros do endereço. */
function filterParams({
  query,
  theme,
  moment,
  season,
  genre,
  page,
  all,
  searchIn,
}: LibraryFilters): URLSearchParams {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (query && searchIn !== 'all') params.set('in', searchIn);
  if (theme) params.set('theme', theme);
  if (moment) params.set('moment', moment);
  if (season) params.set('season', season);
  if (genre) params.set('genre', genre);
  if (page > 1) params.set('page', String(page));
  if (all) params.set('view', 'all');
  return params;
}

const hrefOf = (path: string, params: URLSearchParams) =>
  params.size > 0 ? `${path}?${params.toString()}` : path;

export function libraryHref(filters: LibraryFilters): string {
  return hrefOf('/songs', filterParams(filters));
}

/** A página do artista com os seus filtros, sem perder o ponto da Biblioteca de onde se abriu. */
export function artistHref(artistId: string, filters: LibraryFilters, back: string | null): string {
  const params = filterParams(filters);
  if (back) params.set('back', back);
  return hrefOf(`/artists/${encodeURIComponent(artistId)}`, params);
}
