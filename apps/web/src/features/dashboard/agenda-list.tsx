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
import { DateStamp } from './date-stamp';

interface AgendaListProps {
  readonly labelledBy: string;
  readonly events: readonly MinistryEvent[];
}

export function AgendaList({ labelledBy, events }: AgendaListProps) {
  return (
    <ul aria-labelledby={labelledBy} className="panel divided overflow-hidden">
      {events.map((event) => (
        <AgendaRow key={event.id} event={event} />
      ))}
    </ul>
  );
}

function AgendaRow({ event }: { event: MinistryEvent }) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  return (
    <li>
      <Link
        href={`/events/${event.id}`}
        className="flex min-w-0 items-center gap-4 p-3 no-underline hover:bg-accent focus-visible:-outline-offset-2"
      >
        <span className="sr-only">{formatDate(event.startsAt, event.timezone, event.endDate)}</span>
        <DateStamp date={dateParts(event.startsAt, event.timezone)} size="row" />
        <span className="grid min-w-0 flex-1 gap-0.5">
          <span className="font-semibold wrap-anywhere">{event.title}</span>
          <span className="text-sm wrap-anywhere text-muted-foreground">
            {formatEventHours(event.startsAt, event.timezone, event.endTime, t)} ·{' '}
            {t.eventTypes[event.type]} · {event.location}
          </span>
        </span>
        <ChevronRight aria-hidden size={20} className="shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
