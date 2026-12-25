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

/** O relatório de uso, só para quem administra a plataforma: o servidor recusa os demais. */
export function useUsage() {
  const api = useApi();
  return useQuery({ queryKey: queryKeys.usage, queryFn: () => api.admin.usage() });
}
