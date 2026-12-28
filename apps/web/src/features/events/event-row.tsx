'use client';

import {
  formatEventHours,
  useCanInviteTo,
  useEventDateParts,
  useFormatEventDate,
  useMessages,
} from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { cn } from '../../lib/utils';
import { ShareEventButton } from '../event-guests/share-event';
import { CalendarPage, type CalendarTone } from './calendar-page';

/** Evento como linha de lista: a folhinha, o título, o cancelamento e a fita do que é agora. */
export function EventRow({
  event,
  tone,
  shareable = false,
  note,
}: {
  event: MinistryEvent;
  tone: CalendarTone;
  /** A pessoa gerencia eventos: pode convidar quem vai tocar (BR62). */
  shareable?: boolean;
  /** Uma linha a mais, como de quem é o convite. */
  note?: string | null;
}) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  const cancelled = event.status === 'cancelled';
  const faded = cancelled || tone === 'past';
  const canInvite = useCanInviteTo(event) && shareable;
  return (
    <li className="relative flex items-center">
      <Link
        href={`/events/${event.id}`}
        className="flex min-w-0 flex-1 items-center gap-3.5 px-4 py-3 no-underline hover:bg-accent focus-visible:-outline-offset-2"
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
          {note && <span className="text-[13px] wrap-anywhere text-muted-foreground">{note}</span>}
        </span>
        {cancelled && <span className="badge badge-danger">{t.eventStatuses.cancelled}</span>}
        <ChevronRight
          aria-hidden
          size={18}
          strokeWidth={1.75}
          className="shrink-0 text-muted-foreground"
        />
      </Link>
      {canInvite && (
        <div className="shrink-0 pe-2">
          <ShareEventButton event={event} />
        </div>
      )}
      {tone === 'now' && (
        <span
          aria-hidden
          className={cn('ribbon ribbon-small', canInvite ? 'right-24' : 'right-12')}
        />
      )}
    </li>
  );
}

/** Uma lista toda num momento, ou cada evento no seu, como os dias do calendário. */
type ListTone = CalendarTone | ((event: MinistryEvent) => CalendarTone);

export function EventList({
  label,
  events,
  tone,
  shareable = false,
  noteOf,
}: {
  label: string;
  events: readonly MinistryEvent[];
  tone: ListTone;
  shareable?: boolean;
  noteOf?: (event: MinistryEvent) => string | null;
}) {
  const surface = tone === 'now' ? 'rounded-2xl border-2 border-primary bg-secondary' : 'panel';
  const toneOf = typeof tone === 'function' ? tone : () => tone;
  return (
    <ul aria-label={label} className={`divided overflow-hidden ${surface}`}>
      {events.map((event) => (
        <EventRow
          key={event.id}
          event={event}
          tone={toneOf(event)}
          shareable={shareable}
          note={noteOf?.(event) ?? null}
        />
      ))}
    </ul>
  );
}

/** O que está acontecendo agora, destacado com a cor da paleta escolhida (BR18). */
export function InProgressEvents({
  events,
  shareable = false,
}: {
  events: readonly MinistryEvent[];
  shareable?: boolean;
}) {
  const t = useMessages();
  if (events.length === 0) return null;
  return (
    <section className="mb-8 grid gap-3">
      <h2 className="text-primary">{t.events.inProgress}</h2>
      <EventList label={t.events.inProgress} events={events} tone="now" shareable={shareable} />
    </section>
  );
}
