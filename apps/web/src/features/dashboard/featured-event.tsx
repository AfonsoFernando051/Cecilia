'use client';

import {
  formatEventHours,
  useEventDateParts,
  useFormatEventDate,
  useMessages,
} from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { ArrowRight, Clock, MapPin, Music, Tag } from 'lucide-react';
import { useId } from 'react';
import { ButtonLink } from '../../components/ui/button';
import { cn } from '../../lib/utils';
import { ShareEventButton } from '../event-guests/share-event';
import { CalendarPage } from '../events/calendar-page';
import { playPathOf } from '../musician-mode/play-path';

interface FeaturedEventProps {
  readonly event: MinistryEvent;
  readonly happeningNow: boolean;
  /** Com o repertório publicado, dá para abrir o modo músico. */
  readonly published: boolean;
  /** A pessoa gerencia eventos: pode convidar quem vai tocar (BR62). */
  readonly shareable?: boolean;
}

/**
 * O evento em destaque. Em andamento, ganha a fita do marcador e o fundo da paleta; a cor fica na
 * folhinha, no status e no botão, e o título continua na cor do texto.
 */
export function FeaturedEvent({
  event,
  happeningNow,
  published,
  shareable = false,
}: FeaturedEventProps) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  const headingId = useId();
  const details = [
    { icon: Clock, text: formatEventHours(event.startsAt, event.timezone, event.endTime, t) },
    { icon: Tag, text: t.eventTypes[event.type] },
    { icon: MapPin, text: event.location },
  ];

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        'relative grid min-w-0 gap-4 rounded-2xl p-5 sm:px-7 sm:py-6',
        happeningNow ? 'border-2 border-primary bg-secondary' : 'border border-border bg-card',
      )}
    >
      {happeningNow && <span aria-hidden className="ribbon right-5 sm:right-8" />}
      <h2
        id={headingId}
        className={cn(
          'flex items-center gap-2 text-xs font-extrabold tracking-[0.14em] uppercase',
          happeningNow ? 'text-secondary-foreground' : 'text-primary',
        )}
      >
        {happeningNow && (
          <span aria-hidden className="size-2 rounded-full bg-primary ring-4 ring-card" />
        )}
        {happeningNow ? t.events.inProgress : t.home.nextEvent}
      </h2>
      {/* No celular o título usa a largura toda, para um nome longo não virar uma coluna. */}
      <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-3 sm:gap-x-6 sm:gap-y-2">
        <h3 className="col-span-2 text-[1.625rem] leading-tight font-extrabold tracking-tight wrap-anywhere sm:col-span-1 sm:col-start-2 sm:text-3xl">
          {event.title}
        </h3>
        <div className="sm:col-start-1 sm:row-span-2 sm:row-start-1">
          <CalendarPage
            date={dateParts(event.startsAt, event.timezone, event.endDate)}
            size="card"
          />
        </div>
        <div className="grid min-w-0 gap-2 pt-1.5 sm:col-start-2 sm:pt-0">
          <p className="text-[15px] font-semibold">
            {formatDate(event.startsAt, event.timezone, event.endDate)}
          </p>
          <ul className="flex flex-col gap-1 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5">
            {details.map(({ icon: Icon, text }) => (
              <li key={text} className="flex min-w-0 items-start gap-1.5">
                <Icon
                  aria-hidden
                  size={16}
                  strokeWidth={1.75}
                  className={cn(
                    'mt-0.5 shrink-0',
                    happeningNow ? 'text-secondary-foreground' : 'text-primary',
                  )}
                />
                <span className="min-w-0 wrap-anywhere">{text}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {/* No celular o ícone fica ao lado do botão principal; no computador, no fim da linha. */}
        <div className="flex items-center gap-2 sm:contents">
          <ButtonLink
            className="grow sm:grow-0"
            href={`/events/${event.id}`}
            aria-label={t.home.openEventNamed(event.title)}
          >
            {t.home.openEvent}
            <ArrowRight aria-hidden />
          </ButtonLink>
          {shareable && (
            <div className="sm:order-last">
              <ShareEventButton event={event} />
            </div>
          )}
        </div>
        {published && (
          <ButtonLink href={playPathOf(event)} variant="outline">
            <Music aria-hidden />
            {t.events.openMusician}
          </ButtonLink>
        )}
      </div>
    </section>
  );
}
