import type { EventDateParts } from '@missa/app-core';
import { cn } from '../../lib/utils';

/** Agora (faixa da paleta), por vir (faixa clara) ou passado e cancelado (apagado). */
export type CalendarTone = 'now' | 'next' | 'past';

const BAND: Readonly<Record<CalendarTone, string>> = {
  now: 'bg-primary text-primary-foreground',
  next: 'bg-secondary text-secondary-foreground',
  past: 'bg-muted text-muted-foreground',
};

interface CalendarPageProps {
  readonly date: EventDateParts;
  /** `card` no evento em destaque, `row` nas listas e `mini` na barra lateral. */
  readonly size: 'card' | 'row' | 'mini';
  readonly tone?: CalendarTone;
  /** A página em branco do estado vazio. */
  readonly blank?: boolean;
}

/**
 * A folhinha da paróquia: o mês na faixa, o dia grande e o dia da semana. É desenho; quem a usa
 * escreve a data por extenso para o leitor de tela.
 */
export function CalendarPage({ date, size, tone = 'next', blank = false }: CalendarPageProps) {
  const period = date.day.includes('–');
  // "DEZ–JAN" só cabe na faixa sem o espaçamento entre as letras.
  const twoMonths = date.month.includes('–');
  if (size === 'card') {
    return <CardPage date={date} period={period} twoMonths={twoMonths} blank={blank} />;
  }
  const mini = size === 'mini';
  return (
    <span
      aria-hidden
      className={cn(
        'block shrink-0 overflow-hidden border border-border bg-card text-center',
        mini ? 'w-9 rounded-lg' : 'w-12 rounded-[10px]',
      )}
    >
      <span
        className={cn(
          'block font-extrabold uppercase',
          mini ? 'py-0.5 text-[9px]' : 'py-[3px]',
          !mini && (twoMonths ? 'text-[9px]' : 'text-[10px]'),
          twoMonths ? 'tracking-normal' : 'tracking-[0.14em]',
          BAND[tone],
        )}
      >
        {date.month}
      </span>
      <span
        className={cn(
          'block leading-5 font-extrabold tracking-tight tabular-nums',
          mini ? 'pt-0.5 pb-1 text-base' : 'pt-[5px]',
          !mini && (period ? 'text-sm' : 'text-xl'),
          tone === 'past' && 'text-muted-foreground',
        )}
      >
        {date.day}
      </span>
      {!mini && (
        <span className="block pt-px pb-[5px] text-[10px] font-semibold text-muted-foreground">
          {date.weekday}
          {date.year && <span className="block tabular-nums">{date.year}</span>}
        </span>
      )}
    </span>
  );
}

interface CardPageProps {
  readonly date: EventDateParts;
  readonly period: boolean;
  readonly twoMonths: boolean;
  readonly blank: boolean;
}

/** A folhinha grande, com as argolas de pendurar na parede. */
function CardPage({ date, period, twoMonths, blank }: CardPageProps) {
  return (
    <span aria-hidden className="relative block w-[4.5rem] shrink-0 pt-1.5 sm:w-[5.25rem]">
      <span
        className={cn(
          'block overflow-hidden rounded-xl border bg-card text-center',
          blank ? 'border-dashed border-input' : 'border-border',
        )}
      >
        <span
          className={cn(
            'block py-1.5 text-xs font-extrabold uppercase',
            twoMonths ? 'tracking-normal' : 'tracking-[0.16em]',
            blank ? BAND.past : BAND.now,
          )}
        >
          {date.month}
        </span>
        <span
          className={cn(
            'block pt-2.5 leading-none font-extrabold tracking-tight tabular-nums',
            period ? 'text-xl sm:text-2xl' : 'text-[2.125rem] sm:text-[2.5rem]',
            blank && 'text-muted-foreground',
          )}
        >
          {date.day}
        </span>
        <span className="block min-h-7 pt-1 pb-2.5 text-xs font-semibold text-muted-foreground">
          {date.weekday}
          {date.year && ` ${date.year}`}
        </span>
      </span>
      <span className="absolute top-0 left-[1.125rem] h-[13px] w-1.5 rounded-full bg-foreground sm:left-6" />
      <span className="absolute top-0 right-[1.125rem] h-[13px] w-1.5 rounded-full bg-foreground sm:right-6" />
    </span>
  );
}
