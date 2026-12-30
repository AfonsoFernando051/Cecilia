export const LITURGICAL_MOMENTS = [
  'entrance',
  'penitential',
  'gloria',
  'psalm',
  'gospel_acclamation',
  'offertory',
  'holy',
  'amen',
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
  /** Verdadeiro só nos dados fictícios da demonstração. */
  readonly isMock: boolean;
  /** Falso enquanto ninguém conferiu os dados contra a referência editorial (ADR-023). */
  readonly reviewed: boolean;
}

/** Ano das leituras dominicais. */
export type SundayCycle = 'A' | 'B' | 'C';

/**
 * O que identifica uma liturgia de um ano para outro: nem o nome, que muda com a tradução, nem a
 * data. `cycle` é nulo quando as leituras são as mesmas todos os anos.
 */
export interface LiturgyRef {
  readonly celebration: string;
  readonly cycle: SundayCycle | null;
}

/** `geral` é o Calendário Romano Geral; `BR`, o mesmo com as transferências do Brasil. */
export type CalendarRegion = 'geral' | 'BR';

/** O que a Missa da noite já celebra quando o dia seguinte começa na véspera (NUALC n. 3). */
export interface EveningMass {
  readonly celebration: string;
  readonly season: LiturgicalSeason;
  readonly color: LiturgicalColorName;
  readonly gloria: boolean;
  readonly liturgy?: LiturgyRef;
}

/** Dia litúrgico de fonte versionada. Os clientes leem as regras (ex.: Glória) deste dado. */
export interface LiturgicalDay {
  readonly date: string;
  readonly region: string;
  readonly celebration: string;
  readonly season: LiturgicalSeason;
  readonly color: LiturgicalColorName;
  readonly gloria: boolean;
  /** Ausente no dia de semana sem celebração própria. */
  readonly liturgy?: LiturgyRef;
  readonly source: LiturgicalSource;
  /** O que a pessoa precisa saber sobre este dia, como uma possível transferência. */
  readonly notice?: string;
  readonly evening?: EveningMass;
}
