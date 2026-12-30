/**
 * A busca, os filtros e a página da Biblioteca. A web os guarda no endereço; o app, na tela.
 */
import type { LiturgicalMoment, LiturgicalSeason, SongGenre, SongTheme } from '@missa/domain';

/**
 * O que a busca mostra: músicas e artistas juntos, ou só um dos dois. Sem texto buscado não há
 * artista, e vale "all".
 */
export const SEARCH_IN = ['all', 'songs', 'artists'] as const;
export type SearchIn = (typeof SEARCH_IN)[number];

export interface LibraryFilters {
  readonly query: string;
  readonly theme: SongTheme | '';
  readonly moment: LiturgicalMoment | '';
  readonly season: LiturgicalSeason | '';
  readonly genre: SongGenre | '';
  readonly page: number;
  /** A lista do acervo inteiro, pedida sem busca nem filtro. */
  readonly all: boolean;
  readonly searchIn: SearchIn;
}

/** O servidor recusa buscas maiores. */
export const MAX_QUERY_LENGTH = 100;

export const NO_FILTERS: LibraryFilters = {
  query: '',
  theme: '',
  moment: '',
  season: '',
  genre: '',
  page: 1,
  all: false,
  searchIn: 'all',
};

/**
 * Cada marca só existe na sua categoria: momento e tempo litúrgico, na Missa (BR23); gênero, em
 * Resenha/Fraternidade (BR83).
 */
export function onlyThemeMarks(filters: LibraryFilters): LibraryFilters {
  return {
    ...filters,
    ...(filters.theme === 'mass' ? {} : { moment: '', season: '' }),
    ...(filters.theme === 'fellowship' ? {} : { genre: '' }),
  };
}

/** Todo filtro novo volta à primeira página; sem texto buscado, volta a mostrar tudo. */
export function changeFilters(
  filters: LibraryFilters,
  change: Partial<LibraryFilters>,
): LibraryFilters {
  const next = onlyThemeMarks({ ...filters, page: 1, ...change });
  return next.query.trim() === '' ? { ...next, searchIn: 'all' } : next;
}

/** Com busca, filtro, página ou o acervo inteiro, os resultados ocupam a tela da descoberta. */
export function showsResults({ query, theme, page, all }: LibraryFilters): boolean {
  return query.trim() !== '' || theme !== '' || page > 1 || all;
}

/** Há o que limpar: sem isso, a saída dos resultados é voltar à descoberta. */
export function isFiltered({ query, theme, moment, season, genre }: LibraryFilters): boolean {
  return Boolean(query.trim() || theme || moment || season || genre);
}
