import type { PublicSongFilter } from '@missa/api-client';
import {
  LITURGICAL_MOMENTS,
  LITURGICAL_SEASONS,
  type LiturgicalMoment,
  type LiturgicalSeason,
} from '@missa/domain';

export const LISTS_PATH = '/musicas';

/** Em português, porque o endereço aparece no resultado da busca. Mudar um deles quebra links. */
const MOMENT_SLUGS: Readonly<Record<LiturgicalMoment, string>> = {
  entrance: 'entrada',
  penitential: 'ato-penitencial',
  gloria: 'gloria',
  psalm: 'salmo',
  gospel_acclamation: 'aclamacao-ao-evangelho',
  offertory: 'ofertorio',
  holy: 'santo',
  amen: 'amem',
  lamb_of_god: 'cordeiro-de-deus',
  communion: 'comunhao',
  thanksgiving: 'acao-de-gracas',
  final: 'final',
};
const SEASON_SLUGS: Readonly<Record<LiturgicalSeason, string>> = {
  advent: 'advento',
  christmas: 'natal',
  ordinary: 'tempo-comum',
  lent: 'quaresma',
  triduum: 'triduo-pascal',
  easter: 'tempo-pascal',
};

export function pathOf(filter: PublicSongFilter, page = 1): `${typeof LISTS_PATH}/${string}` {
  const slug = 'moment' in filter ? MOMENT_SLUGS[filter.moment] : SEASON_SLUGS[filter.season];
  return `${LISTS_PATH}/${slug}${page > 1 ? `?pagina=${page}` : ''}`;
}

export function listAt(slug: string): PublicSongFilter | null {
  const moment = LITURGICAL_MOMENTS.find((name) => MOMENT_SLUGS[name] === slug);
  if (moment) return { moment };
  const season = LITURGICAL_SEASONS.find((name) => SEASON_SLUGS[name] === slug);
  return season ? { season } : null;
}

/** O número em `?pagina=`; `null` quando não é uma página, e a rota responde 404. */
export function pageNumber(value: string | readonly string[] | undefined): number | null {
  if (value === undefined) return 1;
  return typeof value === 'string' && /^[1-9]\d{0,3}$/.test(value) ? Number(value) : null;
}
