'use client';

import {
  formatEventHours,
  useEventDateParts,
  useFormatEventDate,
  useMessages,
} from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '../../lib/utils';
import { CalendarPage, type CalendarTone } from './calendar-page';

/** Evento como linha de lista: a folhinha, o título, o cancelamento e a fita do que é agora. */
export function EventRow({ event, tone }: { event: MinistryEvent; tone: CalendarTone }) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  const cancelled = event.status === 'cancelled';
  const faded = cancelled || tone === 'past';
  return (
    <li className="relative">
      <Link
        href={`/events/${event.id}`}
        className="flex min-w-0 items-center gap-3.5 px-4 py-3 no-underline hover:bg-accent focus-visible:-outline-offset-2"
      >
        <span className="sr-only">{formatDate(event.startsAt, event.timezone, event.endDate)}</span>
        <CalendarPage
          date={dateParts(event.startsAt, event.timezone, event.endDate)}
          size="row"
          tone={cancelled ? 'past' : tone}
        />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span
            className={cn(
              'text-[15px] font-bold wrap-anywhere',
              cancelled && 'line-through',
              faded && 'text-muted-foreground',
            )}
          >
            {event.title}
          </span>
          <span className="text-[13px] leading-snug wrap-anywhere text-muted-foreground">
            {formatEventHours(event.startsAt, event.timezone, event.endTime, t)} ·{' '}
            {t.eventTypes[event.type]} · {event.location}
          </span>
        </span>
        {cancelled && <span className="badge badge-danger">{t.eventStatuses.cancelled}</span>}
        <ChevronRight
          aria-hidden
          size={18}
          strokeWidth={1.75}
          className="shrink-0 text-muted-foreground"
        />
      </Link>
      {tone === 'now' && <span aria-hidden className="ribbon ribbon-small right-12" />}
    </li>
  );
}

/** Uma lista toda num momento, ou cada evento no seu, como os dias do calendário. */
type ListTone = CalendarTone | ((event: MinistryEvent) => CalendarTone);

export function EventList({
  label,
  events,
  tone,
}: {
  label: string;
  events: readonly MinistryEvent[];
  tone: ListTone;
}) {
  const surface = tone === 'now' ? 'rounded-2xl border-2 border-primary bg-secondary' : 'panel';
  const toneOf = typeof tone === 'function' ? tone : () => tone;
  return (
    <ul aria-label={label} className={`divided overflow-hidden ${surface}`}>
      {events.map((event) => (
        <EventRow key={event.id} event={event} tone={toneOf(event)} />
      ))}
    </ul>
  );
}

/** O que está acontecendo agora, destacado com a cor da paleta escolhida (BR18). */
export function InProgressEvents({ events }: { events: readonly MinistryEvent[] }) {
  const t = useMessages();
  if (events.length === 0) return null;
  return (
    <section className="mb-8 grid gap-3">
      <h2 className="text-primary">{t.events.inProgress}</h2>
      <EventList label={t.events.inProgress} events={events} tone="now" />
    </section>
  );
}
