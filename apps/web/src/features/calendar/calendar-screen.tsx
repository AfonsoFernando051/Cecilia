'use client';

import { queryKeys } from '@missa/api-client';
import { liturgicalColorLabels, type LiturgicalDay } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import { useClock } from '../../providers/clock';
import { useApi } from '../../providers/data-provider';
import { EventList } from '../events/event-row';
import { localDateOf } from '../events/event-format';
import { useMinistryEvents } from '../events/queries';
import { LiturgicalColorMark, LiturgicalDaySummary } from '../liturgy/liturgical-day';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { monthGrid, monthLabel, shiftMonth, type YearMonth } from './month-grid';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const dayNumber = (date: string) => Number(date.slice(-2));

const spokenDate = (date: string) =>
  new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );

function DayCell({
  date,
  day,
  eventCount,
  selected,
  onSelect,
}: {
  date: string;
  day: LiturgicalDay | undefined;
  eventCount: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const label = [
    spokenDate(date),
    day && `${day.celebration}, cor ${liturgicalColorLabels[day.color].toLowerCase()}`,
    eventCount > 0 && `${eventCount} evento(s)`,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <button
      type="button"
      className="calendar-cell grid cursor-pointer content-start justify-items-start gap-1"
      aria-label={label}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="text-sm font-semibold">{dayNumber(date)}</span>
      {day && <LiturgicalColorMark color={day.color} />}
      {eventCount > 0 && <span aria-hidden className="h-1 w-5 rounded-full bg-primary" />}
    </button>
  );
}

export function CalendarScreen() {
  return <MinistryScope>{(scope) => <CalendarContent {...scope} />}</MinistryScope>;
}

function CalendarContent({ ministry, can }: MinistryContextValue) {
  const api = useApi();
  const now = useClock()();
  const [month, setMonth] = useState<YearMonth>({
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  });
  const [selected, setSelected] = useState<string | null>(null);
  const liturgy = useQuery({
    queryKey: queryKeys.liturgyMonth(month.year, month.month),
    queryFn: () => api.liturgy.month(month.year, month.month),
  });
  const events = useMinistryEvents(ministry.ministry.id);
  const eventsOn = (date: string) =>
    (events.data ?? []).filter((e) => localDateOf(e.startsAt, e.timezone) === date);
  const dayOn = (date: string) => liturgy.data?.find((d) => d.date === date);

  const move = (step: -1 | 1) => {
    setMonth((current) => shiftMonth(current, step));
    setSelected(null);
  };

  return (
    <>
      <PageHeader
        eyebrow={ministry.ministry.name}
        title="Calendário litúrgico"
        description={
          <p className="flex flex-wrap items-center gap-2">
            <MockBadge label="Calendário fictício" />
            Dados de demonstração; a fonte oficial ainda não foi definida.
          </p>
        }
      />
      <div className="mb-4 flex items-center justify-between gap-3">
        <Button variant="outline" size="icon" aria-label="Mês anterior" onClick={() => move(-1)}>
          <ChevronLeft aria-hidden strokeWidth={1.75} />
        </Button>
        <h2 aria-live="polite">{monthLabel(month)}</h2>
        <Button variant="outline" size="icon" aria-label="Próximo mês" onClick={() => move(1)}>
          <ChevronRight aria-hidden strokeWidth={1.75} />
        </Button>
      </div>
      {liturgy.isError && (
        <ErrorState error={liturgy.error} onRetry={() => void liturgy.refetch()} />
      )}
      {liturgy.isPending && <LoadingState label="Carregando o calendário" />}
      <div className="calendar-grid">
        {WEEKDAYS.map((weekday) => (
          <span key={weekday} aria-hidden className="bg-card p-1.5 text-xs text-muted-foreground">
            {weekday}
          </span>
        ))}
        {monthGrid(month).map((date, index) =>
          date === null ? (
            <span key={`empty-${index}`} aria-hidden className="calendar-cell" />
          ) : (
            <DayCell
              key={date}
              date={date}
              day={dayOn(date)}
              eventCount={eventsOn(date).length}
              selected={selected === date}
              onSelect={() => setSelected(date)}
            />
          ),
        )}
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        O círculo mostra a cor litúrgica e o traço indica dia com evento.
      </p>
      {selected && (
        <section className="mt-6 grid gap-4" aria-label={`Detalhes de ${spokenDate(selected)}`}>
          <LiturgicalDaySummary day={dayOn(selected) ?? null} />
          {eventsOn(selected).length > 0 ? (
            <EventList label="Eventos do dia" events={eventsOn(selected)} />
          ) : (
            <p className="text-muted-foreground">Nenhum evento nesta data.</p>
          )}
          {can('manage_events') && (
            <ButtonLink href={`/events/new?date=${selected}`} className="justify-self-start">
              Criar evento nesta data
            </ButtonLink>
          )}
        </section>
      )}
    </>
  );
}
