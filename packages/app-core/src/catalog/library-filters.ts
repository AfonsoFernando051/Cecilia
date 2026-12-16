/**
 * A busca, os filtros e a página da Biblioteca. A web os guarda no endereço; o app, na tela.
 */
import type { LiturgicalMoment, LiturgicalSeason, SongTheme } from '@missa/domain';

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

/** Momento e tempo litúrgico só existem na missa (BR23). */
export function onlyMassMarks(filters: LibraryFilters): LibraryFilters {
  return filters.theme === 'mass' ? filters : { ...filters, moment: '', season: '' };
}

/** Todo filtro novo volta à primeira página. */
export function changeFilters(
  filters: LibraryFilters,
  change: Partial<LibraryFilters>,
): LibraryFilters {
  return onlyMassMarks({ ...filters, page: 1, ...change });
}

/** Com busca, filtro, página ou o acervo inteiro, os resultados ocupam a tela da descoberta. */
export function showsResults({ query, theme, page, all }: LibraryFilters): boolean {
  return query.trim() !== '' || theme !== '' || page > 1 || all;
}

/** Há o que limpar: sem isso, a saída dos resultados é voltar à descoberta. */
export function isFiltered({ query, theme, moment, season }: LibraryFilters): boolean {
  return Boolean(query.trim() || theme || moment || season);
}
