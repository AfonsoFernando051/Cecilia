'use client';

import { queryKeys } from '@missa/api-client';
import {
  formatEventHours,
  useApi,
  useEventDateParts,
  useFeatures,
  useFormatEventDate,
  useMessages,
} from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Clock, MapPin, Music, Tag } from 'lucide-react';
import { useId } from 'react';
import { ButtonLink } from '../../components/ui/button';
import { DateStamp } from './date-stamp';

/** O modo músico só existe para repertório publicado, como na tela do evento. */
function useHasPublishedSetlist(eventId: string): boolean {
  const api = useApi();
  const features = useFeatures();
  const setlist = useQuery({
    queryKey: queryKeys.setlist(eventId),
    queryFn: () => api.setlists.get(eventId),
    enabled: features.setlists,
  });
  return Boolean(setlist.data?.published);
}

interface FeaturedEventProps {
  readonly event: MinistryEvent;
  readonly happeningNow: boolean;
}

export function FeaturedEvent({ event, happeningNow }: FeaturedEventProps) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  const published = useHasPublishedSetlist(event.id);
  const headingId = useId();
  const surface = happeningNow
    ? 'border-primary bg-secondary text-secondary-foreground'
    : 'border-border bg-card';
  const details = [
    { icon: Clock, text: formatEventHours(event.startsAt, event.timezone, event.endTime, t) },
    { icon: Tag, text: t.eventTypes[event.type] },
    { icon: MapPin, text: event.location },
  ];

  return (
    <section
      aria-labelledby={headingId}
      className={`grid min-w-0 gap-4 rounded-2xl border-2 p-4 sm:p-6 ${surface}`}
    >
      <h2
        id={headingId}
        className={`flex items-center gap-2 text-xs font-semibold tracking-wider uppercase ${
          happeningNow ? '' : 'text-primary'
        }`}
      >
        {happeningNow && <span aria-hidden className="size-2 rounded-full bg-current" />}
        {happeningNow ? t.events.inProgress : t.home.nextEvent}
      </h2>
      {/* No celular o título usa a largura toda, para um nome longo não virar uma coluna. */}
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:gap-x-6 sm:gap-y-2">
        <h3 className="col-span-2 text-2xl font-bold wrap-anywhere sm:col-span-1 sm:col-start-2 sm:text-3xl">
          {event.title}
        </h3>
        <div className="sm:col-start-1 sm:row-span-2 sm:row-start-1">
          <DateStamp date={dateParts(event.startsAt, event.timezone)} size="card" />
        </div>
        <div className="grid min-w-0 gap-2 sm:col-start-2">
          <p className="text-sm font-semibold">
            {formatDate(event.startsAt, event.timezone, event.endDate)}
          </p>
          <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            {details.map(({ icon: Icon, text }) => (
              <li key={text} className="flex min-w-0 items-start gap-1.5">
                <Icon aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0" />
                <span className="min-w-0 wrap-anywhere">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <ButtonLink href={`/events/${event.id}`} aria-label={t.home.openEventNamed(event.title)}>
          {t.home.openEvent}
          <ArrowRight aria-hidden />
        </ButtonLink>
        {published && (
          <ButtonLink href={`/play/${event.id}`} variant="outline">
            <Music aria-hidden />
            {t.events.openMusician}
          </ButtonLink>
        )}
      </div>
    </section>
  );
}
