/** A busca, os filtros e a página da Biblioteca, como vão no endereço. */
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  SONG_THEMES,
  type LiturgicalMoment,
  type LiturgicalSeason,
  type SongTheme,
} from '@missa/domain';

export interface LibraryFilters {
  readonly query: string;
  readonly theme: SongTheme | '';
  readonly moment: LiturgicalMoment | '';
  readonly season: LiturgicalSeason | '';
  readonly page: number;
  /** A lista do acervo inteiro, pedida sem busca nem filtro. */
  readonly all: boolean;
}

/** O servidor recusa buscas maiores. */
export const MAX_QUERY_LENGTH = 100;

export const NO_FILTERS: LibraryFilters = {
  query: '',
  theme: '',
  moment: '',
  season: '',
  page: 1,
  all: false,
};

const known = <T extends string>(values: readonly T[], value: string | null): T | '' =>
  values.find((candidate) => candidate === value) ?? '';

/** Momento e tempo litúrgico só existem na missa (BR23). */
function onlyMassMarks(filters: LibraryFilters): LibraryFilters {
  return filters.theme === 'mass' ? filters : { ...filters, moment: '', season: '' };
}

export function parseLibraryFilters(params: Pick<URLSearchParams, 'get'>): LibraryFilters {
  const page = Number(params.get('page'));
  return onlyMassMarks({
    query: (params.get('q') ?? '').slice(0, MAX_QUERY_LENGTH),
    theme: known(SONG_THEMES, params.get('theme')),
    moment: known(LITURGICAL_MOMENTS, params.get('moment')),
    season: known(LITURGICAL_SEASONS, params.get('season')),
    page: Number.isInteger(page) && page > 1 ? page : 1,
    all: params.get('view') === 'all',
  });
}

export function libraryHref({ query, theme, moment, season, page, all }: LibraryFilters): string {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (theme) params.set('theme', theme);
  if (moment) params.set('moment', moment);
  if (season) params.set('season', season);
  if (page > 1) params.set('page', String(page));
  if (all) params.set('view', 'all');
  const search = params.toString();
  return search ? `/songs?${search}` : '/songs';
}

export function changeFilters(
  filters: LibraryFilters,
  change: Partial<LibraryFilters>,
): LibraryFilters {
  return onlyMassMarks({ ...filters, page: 1, ...change });
}

export function showsResults({ query, theme, page, all }: LibraryFilters): boolean {
  return query.trim() !== '' || theme !== '' || page > 1 || all;
}
