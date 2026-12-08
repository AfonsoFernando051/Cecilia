'use client';

import { type MinistryEvent } from '@missa/domain';
import Link from 'next/link';
import { useFormatEventDate, formatEventHours, useMessages } from '@missa/app-core';

/** Evento como linha de lista (sem cartões), com estado de cancelamento visível. */
export function EventRow({ event, highlighted }: { event: MinistryEvent; highlighted?: boolean }) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const cancelled = event.status === 'cancelled';
  // Sobre o tom da paleta, o texto secundário perderia contraste.
  const detail = highlighted ? 'text-sm' : 'text-sm text-muted-foreground';
  return (
    <li>
      <Link
        href={`/events/${event.id}`}
        className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-4 no-underline"
      >
        <span className={`w-full sm:w-48 ${detail}`}>
          {formatDate(event.startsAt, event.timezone, event.endDate)}
        </span>
        <span className={`font-semibold ${cancelled ? 'line-through' : ''}`}>{event.title}</span>
        <span className={detail}>
          {t.eventTypes[event.type]} ·{' '}
          {formatEventHours(event.startsAt, event.timezone, event.endTime, t)} · {event.location}
        </span>
        {cancelled && <span className="badge badge-danger">{t.eventStatuses.cancelled}</span>}
      </Link>
    </li>
  );
}

export function EventList({
  label,
  events,
  highlighted,
}: {
  label: string;
  events: readonly MinistryEvent[];
  highlighted?: boolean;
}) {
  const surface = highlighted
    ? 'rounded-2xl border-2 border-primary bg-secondary text-secondary-foreground'
    : 'panel';
  return (
    <ul aria-label={label} className={`divided px-4 ${surface}`}>
      {events.map((event) => (
        <EventRow key={event.id} event={event} highlighted={highlighted} />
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
      <EventList label={t.events.inProgress} events={events} highlighted />
    </section>
  );
}
