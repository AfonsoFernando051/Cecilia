import type { EventDateParts } from '@missa/app-core';

interface DateStampProps {
  readonly date: EventDateParts;
  readonly size: 'card' | 'row';
}

const SIZES = {
  card: { box: 'w-18 rounded-xl py-2 sm:w-24 sm:py-3', day: 'text-4xl sm:text-5xl' },
  row: { box: 'w-14 rounded-lg py-1.5', day: 'text-2xl' },
} as const;

/**
 * Dia e mês como numa folha de calendário. É só desenho: quem usa escreve a data por extenso
 * para o leitor de tela.
 */
export function DateStamp({ date, size }: DateStampProps) {
  const { box, day } = SIZES[size];
  const surface =
    size === 'card'
      ? 'bg-primary text-primary-foreground'
      : 'bg-secondary text-secondary-foreground';
  return (
    <span aria-hidden className={`grid shrink-0 justify-items-center ${box} ${surface}`}>
      {size === 'row' && <span className="text-xs font-medium">{date.weekday}</span>}
      <span className={`font-bold tracking-tight tabular-nums ${day}`}>{date.day}</span>
      <span className="text-xs font-semibold tracking-wider uppercase">{date.month}</span>
      {date.year && <span className="text-xs tabular-nums">{date.year}</span>}
    </span>
  );
}
