export const LITURGICAL_MOMENTS = [
  'entrance',
  'penitential',
  'gloria',
  'psalm',
  'gospel_acclamation',
  'offertory',
  'holy',
  'lamb_of_god',
  'communion',
  'thanksgiving',
  'final',
] as const;

export type LiturgicalMoment = (typeof LITURGICAL_MOMENTS)[number];

export const LITURGICAL_SEASONS = [
  'advent',
  'christmas',
  'ordinary',
  'lent',
  'triduum',
  'easter',
] as const;

export type LiturgicalSeason = (typeof LITURGICAL_SEASONS)[number];

export type LiturgicalColorName = 'green' | 'purple' | 'white' | 'red' | 'rose';

export interface LiturgicalSource {
  readonly name: string;
  readonly version: string;
  /** Verdadeiro enquanto não houver fonte litúrgica autorizada (ADR-005). */
  readonly isMock: boolean;
}

/** Dia litúrgico vindo de fonte versionada. As regras (ex.: Glória) vêm do dado, não do código. */
export interface LiturgicalDay {
  readonly date: string;
  readonly region: string;
  readonly celebration: string;
  readonly season: LiturgicalSeason;
  readonly color: LiturgicalColorName;
  readonly gloria: boolean;
  readonly source: LiturgicalSource;
}
