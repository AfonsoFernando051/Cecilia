'use client';

import { queryKeys, type UsageWeek } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

/** Primeiro o que diz se os ministérios voltaram; depois, de onde vêm as contas. */
const USAGE_METRICS = [
  'activeMinistries',
  'setlistsPublished',
  'eventsCreated',
  'signUps',
  'firstEvents',
  'invitationsCreated',
  'ministryEntries',
] as const satisfies ReadonlyArray<keyof UsageWeek>;

export type UsageMetric = (typeof USAGE_METRICS)[number];

export interface UsageRow {
  readonly startsOn: string;
  /** A semana em curso: os números ainda vão crescer. */
  readonly current: boolean;
  /** A segunda-feira, DD/MM. */
  readonly monday: string;
  readonly counts: ReadonlyArray<{
    readonly metric: UsageMetric;
    /** `null`: naquela semana o servidor ainda não registrava. */
    readonly count: number | null;
  }>;
}

/** As semanas do relatório de uso, prontas para a tela, iguais na web e no app (BR57). */
export const usageRows = (weeks: readonly UsageWeek[]): UsageRow[] =>
  weeks.map((week, index) => ({
    startsOn: week.startsOn,
    current: index === 0,
    monday: week.startsOn.split('-').slice(1).reverse().join('/'),
    counts: USAGE_METRICS.map((metric) => ({ metric, count: week[metric] })),
  }));

/** Cada grupo de gráficos responde a uma pergunta. */
const QUESTIONS = [
  { question: 'habit', metrics: ['activeMinistries', 'setlistsPublished', 'eventsCreated'] },
  { question: 'arrival', metrics: ['signUps', 'firstEvents'] },
  { question: 'teams', metrics: ['invitationsCreated', 'ministryEntries'] },
] as const satisfies ReadonlyArray<{ question: string; metrics: readonly UsageMetric[] }>;

export type UsageQuestion = (typeof QUESTIONS)[number]['question'];

export interface UsageBar {
  readonly startsOn: string;
  readonly monday: string;
  readonly current: boolean;
  readonly count: number | null;
  /** A altura, de 0 ao topo do eixo (1); `null` sem registro: não há barra. */
  readonly share: number | null;
}

export interface UsageChart {
  readonly metric: UsageMetric;
  /** Da semana mais antiga para a atual. */
  readonly bars: readonly UsageBar[];
  /** As marcas do eixo, de 0 ao topo. */
  readonly ticks: readonly number[];
  /** Por semana, nas 4 últimas inteiras e nas 4 anteriores; `null` onde falta registro. */
  readonly average: { readonly recent: number; readonly previous: number | null } | null;
  /** A segunda-feira da primeira semana com registro, quando há semanas sem ele. */
  readonly recordedSince: string | null;
}

const COMPARED_WEEKS = 4;
const MOST_STEPS = 3;

/** Marcas em números inteiros e redondos, com no máximo três intervalos. */
function axisTicks(highest: number): number[] {
  let step = 1;
  // 1, 2, 5, 10, 20, 50…
  for (let index = 0; highest / step > MOST_STEPS; index += 1) step *= index % 3 === 1 ? 2.5 : 2;
  const steps = Math.max(1, Math.ceil(highest / step));
  return Array.from({ length: steps + 1 }, (_, index) => index * step);
}

function averageOf(counts: ReadonlyArray<number | null>): number | null {
  const known = counts.filter((count) => count !== null);
  if (known.length < COMPARED_WEEKS) return null;
  return known.reduce((sum, count) => sum + count, 0) / COMPARED_WEEKS;
}

function chartOf(metric: UsageMetric, rows: readonly UsageRow[]): UsageChart {
  const counts = rows.map((row) => row.counts.find((it) => it.metric === metric)?.count ?? null);
  const ticks = axisTicks(Math.max(0, ...counts.map((count) => count ?? 0)));
  const top = ticks.at(-1) ?? 1;
  const bars = rows
    .map(({ startsOn, monday, current }, index): UsageBar => {
      const count = counts[index] ?? null;
      return { startsOn, monday, current, count, share: count === null ? null : count / top };
    })
    .reverse();
  // A semana atual, ainda incompleta, fica fora da comparação.
  const recent = averageOf(counts.slice(1, 1 + COMPARED_WEEKS));
  const previous = averageOf(counts.slice(1 + COMPARED_WEEKS, 1 + 2 * COMPARED_WEEKS));
  const firstRecorded = bars.find(({ count }) => count !== null);
  return {
    metric,
    bars,
    ticks,
    average: recent === null ? null : { recent, previous },
    recordedSince: bars[0]?.count === null ? (firstRecorded?.monday ?? null) : null,
  };
}

/** As semanas do relatório em gráficos, iguais na web e no app (BR57). */
export function usageCharts(
  weeks: readonly UsageWeek[],
): ReadonlyArray<{ readonly question: UsageQuestion; readonly charts: readonly UsageChart[] }> {
  const rows = usageRows(weeks);
  return QUESTIONS.map(({ question, metrics }) => ({
    question,
    charts: metrics.map((metric) => chartOf(metric, rows)),
  }));
}

/** O relatório de uso, só para quem administra a plataforma: o servidor recusa os demais. */
export function useUsage() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.usage, queryFn: () => api.admin.usage() });
}
