'use client';

import { queryKeys } from '@missa/api-client';
import { eventCoversDate, type LiturgicalDay, type MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { MockBadge } from '../../components/mock-badge';
import { UnreviewedCalendarNote } from '../liturgy/unreviewed-calendar-note';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  formatEventTime,
  monthGrid,
  monthLabel,
  projectedOccurrences,
  shiftMonth,
  useApi,
  useApiMode,
  useClock,
  useEventsByPhase,
  useEventsToPlay,
  useMinistryRecurrences,
  type ProjectedOccurrence,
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
  projectedCount,
  selected,
  today,
  onSelect,
}: {
  date: string;
  today: boolean;
  day: LiturgicalDay | undefined;
  eventCount: number;
  projectedCount: number;
  selected: boolean;
  onSelect: () => void;
}) {
  const t = useMessages();
  const label = [
    formatDayAndMonth(date, t),
    day &&
      t.calendar.celebrationAndColor(day.celebration, t.liturgicalColors[day.color].toLowerCase()),
    eventCount > 0 && t.calendar.eventCount(eventCount),
    projectedCount > 0 && t.calendar.projectedCount(projectedCount),
    today && t.calendar.today,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <button
      type="button"
      className="calendar-cell grid cursor-pointer content-start justify-items-start gap-1"
      aria-label={label}
      aria-pressed={selected}
      aria-current={today ? 'date' : undefined}
      onClick={onSelect}
    >
      <span className={today ? 'calendar-today' : 'text-sm font-semibold'}>{dayNumber(date)}</span>
      {day && <LiturgicalColorMark color={day.color} />}
      {eventCount > 0 && <span aria-hidden className="h-1 w-5 rounded-full bg-primary" />}
      {projectedCount > 0 && (
        <span aria-hidden className="h-1 w-5 rounded-full border border-dashed border-primary" />
      )}
    </button>
  );
}

/** As datas da repetição além dos 90 dias: ainda não são eventos, nem têm tela (BR42). */
function ProjectedList({ occurrences }: { occurrences: readonly ProjectedOccurrence[] }) {
  const t = useMessages();
  return (
    <section className="grid gap-2" aria-labelledby="projected-title">
      <h3 id="projected-title" className="text-sm font-semibold">
        {t.calendar.projectedOfDay}
      </h3>
      <ul aria-labelledby="projected-title" className="grid gap-2">
        {occurrences.map(({ recurrence, startsAt }) => (
          <li
            key={`${recurrence.id}-${startsAt}`}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-dashed border-border px-4 py-3"
          >
            <span className="font-semibold">{recurrence.title}</span>
            <span className="text-sm text-muted-foreground">
              {formatEventTime(startsAt, recurrence.timezone, t)} · {recurrence.location}
            </span>
            <span className="badge">{t.events.recurrence.projected}</span>
          </li>
        ))}
      </ul>
      <p className="field-hint">{t.events.recurrence.projectedHint}</p>
    </section>
  );
}

/** A data de hoje no fuso do aparelho, como as células: AAAA-MM-DD. */
const localDate = (now: Date) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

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
  // "Ir para hoje" só quando leva a outro lugar: outro mês, ou outro dia escolhido.
  const today = localDate(now);
  const awayFromToday =
    month.year !== now.getFullYear() ||
    month.month !== now.getMonth() + 1 ||
    (selected !== null && selected !== today);
  const liturgy = useQuery({
    queryKey: queryKeys.liturgyMonth(month.year, month.month),
    queryFn: () => api.liturgy.month(month.year, month.month),
  });
  const { ministryEvents, events, hostOf } = useEventsToPlay(ministry.ministry.id);
  const recurrences = useMinistryRecurrences(ministry.ministry.id);
  const eventsOn = (date: string) => events.filter((e) => eventCoversDate(e, date));
  const cells = monthGrid(month);
  const days = cells.filter((cell) => cell !== null);
  const projected = projectedOccurrences(
    recurrences.data ?? [],
    ministryEvents,
    { from: days[0] ?? '', to: days.at(-1) ?? '' },
    now,
  );
  const projectedOn = (date: string) => projected.filter((occurrence) => occurrence.date === date);
  const phases = useEventsByPhase(selected ? eventsOn(selected) : []);
  const toneOf = (event: MinistryEvent): CalendarTone =>
    phases.inProgress.includes(event) ? 'now' : phases.past.includes(event) ? 'past' : 'next';
  const noteOf = (event: MinistryEvent) => {
    const host = hostOf(event.id);
    return host && t.eventInvite.hostedBy(host.name);
  };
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
            <UnreviewedCalendarNote />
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
        <div className="flex flex-wrap items-center justify-center gap-x-3">
          <h2 aria-live="polite">{monthLabel(month, t)}</h2>
          {awayFromToday && (
            <Button
              variant="link"
              size="sm"
              onClick={() => {
                setMonth({ year: now.getFullYear(), month: now.getMonth() + 1 });
                setSelected(today);
              }}
            >
              {t.calendar.goToToday}
            </Button>
          )}
        </div>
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
        {cells.map((date, index) =>
          date === null ? (
            <span key={`empty-${index}`} aria-hidden className="calendar-cell" />
          ) : (
            <DayCell
              key={date}
              date={date}
              day={dayOn(date)}
              eventCount={eventsOn(date).length}
              projectedCount={projectedOn(date).length}
              selected={selected === date}
              today={today === date}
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
          <LiturgicalDaySummary day={dayOn(selected) ?? null} sourceNote={false} />
          {eventsOn(selected).length > 0 ? (
            <EventList
              label={t.calendar.eventsOfDay}
              events={eventsOn(selected)}
              tone={toneOf}
              noteOf={noteOf}
            />
          ) : (
            <p className="text-muted-foreground">{t.calendar.noEvents}</p>
          )}
          {projectedOn(selected).length > 0 && (
            <ProjectedList occurrences={projectedOn(selected)} />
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
