'use client';

import { queryKeys } from '@missa/api-client';
import { eventCoversDate, type LiturgicalDay, type MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  monthGrid,
  monthLabel,
  shiftMonth,
  useApi,
  useApiMode,
  useClock,
  useEventsByPhase,
  useMinistryEvents,
  type YearMonth,
  formatDayAndMonth,
  useMessages,
} from '@missa/app-core';
import type { CalendarTone } from '../events/calendar-page';
import { EventList } from '../events/event-row';
import { LiturgicalColorMark, LiturgicalDaySummary } from '../liturgy/liturgical-day';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';

const dayNumber = (date: string) => Number(date.slice(-2));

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
  const t = useMessages();
  const label = [
    formatDayAndMonth(date, t),
    day &&
      t.calendar.celebrationAndColor(day.celebration, t.liturgicalColors[day.color].toLowerCase()),
    eventCount > 0 && t.calendar.eventCount(eventCount),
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
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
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
  const eventsOn = (date: string) => (events.data ?? []).filter((e) => eventCoversDate(e, date));
  const phases = useEventsByPhase(selected ? eventsOn(selected) : []);
  const toneOf = (event: MinistryEvent): CalendarTone =>
    phases.inProgress.includes(event) ? 'now' : phases.past.includes(event) ? 'past' : 'next';
  const dayOn = (date: string) => liturgy.data?.find((d) => d.date === date);

  const move = (step: -1 | 1) => {
    setMonth((current) => shiftMonth(current, step));
    setSelected(null);
  };

  return (
    <>
      <PageHeader
        eyebrow={ministry.ministry.name}
        title={t.calendar.title}
        description={
          demo ? (
            <p className="flex flex-wrap items-center gap-2">
              <MockBadge label={t.liturgy.mockCalendar} />
              {t.calendar.demoData}
            </p>
          ) : (
            <p>{t.unreviewedCalendarNote}</p>
          )
        }
      />
      <div className="mb-4 flex items-center justify-between gap-3">
        <Button
          variant="outline"
          size="icon"
          aria-label={t.pickers.previousMonth}
          onClick={() => move(-1)}
        >
          <ChevronLeft aria-hidden strokeWidth={1.75} />
        </Button>
        <h2 aria-live="polite">{monthLabel(month, t)}</h2>
        <Button
          variant="outline"
          size="icon"
          aria-label={t.pickers.nextMonth}
          onClick={() => move(1)}
        >
          <ChevronRight aria-hidden strokeWidth={1.75} />
        </Button>
      </div>
      {liturgy.isError && (
        <ErrorState error={liturgy.error} onRetry={() => void liturgy.refetch()} />
      )}
      {liturgy.isPending && <LoadingState label={t.calendar.loading} />}
      <div className="calendar-grid">
        {Object.values(t.calendar.weekdays).map((weekday) => (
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
      <p className="mt-2 text-sm text-muted-foreground">{t.calendar.legend}</p>
      {selected && (
        <section
          className="mt-6 grid gap-4"
          aria-label={t.calendar.detailsOf(formatDayAndMonth(selected, t))}
        >
          <LiturgicalDaySummary day={dayOn(selected) ?? null} />
          {eventsOn(selected).length > 0 ? (
            <EventList label={t.calendar.eventsOfDay} events={eventsOn(selected)} tone={toneOf} />
          ) : (
            <p className="text-muted-foreground">{t.calendar.noEvents}</p>
          )}
          {can('manage_events') && (
            <ButtonLink href={`/events/new?date=${selected}`} className="justify-self-start">
              {t.calendar.createHere}
            </ButtonLink>
          )}
        </section>
      )}
    </>
  );
}
