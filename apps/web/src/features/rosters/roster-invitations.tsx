'use client';

import {
  formatEventTime,
  useFormatEventDate,
  useMessages,
  type useRosterInvitations,
} from '@missa/app-core';
import { rosterFunctionNames } from '@missa/i18n';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';

/** No Início: os eventos, de todos os ministérios, em que falta a resposta da pessoa (BR59). */
export function RosterInvitations({
  waiting,
}: {
  readonly waiting: ReturnType<typeof useRosterInvitations>['waiting'];
}) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const titleId = useId();
  if (waiting.length === 0) return null;
  return (
    <section aria-labelledby={titleId} className="grid gap-3">
      <h2 id={titleId}>{t.roster.waiting}</h2>
      <ul className="panel divided">
        {waiting.map(({ event, ministryName, ...functions }) => (
          <li key={event.id}>
            <Link
              href={`/events/${event.id}`}
              className="flex items-center gap-3 px-4 py-3 hover:bg-accent"
            >
              <span className="grid min-w-0 flex-1 gap-0.5 wrap-anywhere">
                <span className="font-semibold">{event.title}</span>
                <span className="text-sm">
                  {formatDate(event.startsAt, event.timezone, event.endDate)},{' '}
                  {formatEventTime(event.startsAt, event.timezone, t)}
                </span>
                <span className="text-sm text-muted-foreground">
                  {[rosterFunctionNames(functions, t), ministryName].filter(Boolean).join(' · ')}
                </span>
              </span>
              <ChevronRight aria-hidden size={20} className="shrink-0 text-muted-foreground" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
