import { eventStatusLabels, eventTypeLabels, type MinistryEvent } from '@missa/domain';
import Link from 'next/link';
import { useFormatEventDate, formatEventTime } from '@missa/app-core';

/** Evento como linha de lista (sem cartões), com estado de cancelamento visível. */
export function EventRow({ event }: { event: MinistryEvent }) {
  const formatDate = useFormatEventDate();
  const cancelled = event.status === 'cancelled';
  return (
    <li>
      <Link
        href={`/events/${event.id}`}
        className="flex flex-wrap items-baseline gap-x-4 gap-y-1 py-4 no-underline"
      >
        <span className="w-full text-sm text-muted-foreground sm:w-48">
          {formatDate(event.startsAt, event.timezone, event.endDate)}
        </span>
        <span className={`font-semibold ${cancelled ? 'line-through' : ''}`}>{event.title}</span>
        <span className="text-sm text-muted-foreground">
          {eventTypeLabels[event.type]} · {formatEventTime(event.startsAt, event.timezone)} ·{' '}
          {event.location}
        </span>
        {cancelled && <span className="badge badge-danger">{eventStatusLabels.cancelled}</span>}
      </Link>
    </li>
  );
}

export function EventList({ label, events }: { label: string; events: readonly MinistryEvent[] }) {
  return (
    <ul aria-label={label} className="panel divided px-4">
      {events.map((event) => (
        <EventRow key={event.id} event={event} />
      ))}
    </ul>
  );
}
