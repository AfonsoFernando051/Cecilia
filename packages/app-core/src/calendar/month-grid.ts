import type { Messages } from '@missa/i18n';

export interface YearMonth {
  readonly year: number;
  /** 1 a 12. */
  readonly month: number;
}

const WEEK = 7;
const pad = (value: number) => String(value).padStart(2, '0');

/** Células do mês em semanas começando no domingo; `null` fora do mês. Datas AAAA-MM-DD. */
export function monthGrid({ year, month }: YearMonth): (string | null)[] {
  const leading = new Date(Date.UTC(year, month - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: (string | null)[] = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: days }, (_, index) => `${year}-${pad(month)}-${pad(index + 1)}`),
  ];
  while (cells.length % WEEK !== 0) cells.push(null);
  return cells;
}

export function shiftMonth({ year, month }: YearMonth, step: -1 | 1): YearMonth {
  const date = new Date(Date.UTC(year, month - 1 + step, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

export function monthLabel({ year, month }: YearMonth, t: Messages): string {
  const text = new Intl.DateTimeFormat(t.locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, 1)));
  return `${text.charAt(0).toLocaleUpperCase(t.locale)}${text.slice(1)}`;
}

/** "6 de dezembro" para uma data AAAA-MM-DD. */
export function formatDayAndMonth(date: string, t: Messages): string {
  return new Intl.DateTimeFormat(t.locale, {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
}
