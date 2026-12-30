'use client';

import {
  formatEventTime,
  useClock,
  useEventDateParts,
  useFormatEventDate,
  useMessages,
} from '@missa/app-core';
import { eventPhase, type EventPhase, type MinistryEvent } from '@missa/domain';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type MouseEvent } from 'react';
import { StatusMessage } from '../../components/states';
import { Button, ButtonLink } from '../../components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '../../components/ui/dialog';
import { cn } from '../../lib/utils';
import { ASKS_ON_ITS_OWN } from '../setlists/leave-guard';
import { CalendarPage, type CalendarTone } from './calendar-page';

const TONES: Readonly<Record<EventPhase, CalendarTone>> = {
  'in-progress': 'now',
  upcoming: 'next',
  past: 'past',
};

interface EventDatesProps {
  /** Em ordem, com a aberta e as canceladas. */
  readonly dates: readonly MinistryEvent[];
  readonly openId: string;
  /** Uma data acabou de entrar na lista. */
  readonly added: boolean;
  /** O repertório tem edição não salva, que se perde ao trocar de tela. */
  readonly unsaved: boolean;
}

/**
 * As datas do mesmo evento, cada uma com a sua tela (BR39). No celular a fileira rola de lado e
 * começa na data aberta, para o repertório continuar perto; a partir de 768 px, quebra a linha.
 */
export function EventDates({ dates, openId, added, unsaved }: EventDatesProps) {
  const t = useMessages();
  const titleId = useId();
  const openDate = useRef<HTMLLIElement>(null);
  const [leavingTo, setLeavingTo] = useState<string | null>(null);

  useEffect(() => {
    const item = openDate.current;
    const row = item?.parentElement;
    if (item && row) row.scrollLeft = item.offsetLeft - (row.clientWidth - item.offsetWidth) / 2;
  }, [openId]);

  return (
    <nav aria-labelledby={titleId} className="grid min-w-0 gap-2">
      <div className="flex flex-wrap items-baseline gap-x-3">
        <h2 id={titleId} className="text-sm font-semibold">
          {t.events.dates.title}
        </h2>
        {added && <StatusMessage>{t.events.dates.added}</StatusMessage>}
      </div>
      <ul className="relative -mx-4 -my-1 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
        {dates.map((date) => (
          <li key={date.id} ref={date.id === openId ? openDate : undefined} className="shrink-0">
            <EventDateLink
              date={date}
              open={date.id === openId}
              onClick={(click) => {
                // Noutra aba ou janela, esta tela continua aberta com a edição.
                if (!unsaved || click.metaKey || click.ctrlKey || click.shiftKey) return;
                click.preventDefault();
                if (date.id !== openId) setLeavingTo(date.id);
              }}
            />
          </li>
        ))}
      </ul>
      <LeaveUnsavedDialog eventId={leavingTo} onClose={() => setLeavingTo(null)} />
    </nav>
  );
}

interface LeaveUnsavedDialogProps {
  /** A data escolhida; `null` com o aviso fechado. */
  readonly eventId: string | null;
  readonly onClose: () => void;
}

/** O repertório é um só, mas a outra data só mostra o que foi salvo: avisa antes de perder a edição. */
function LeaveUnsavedDialog({ eventId, onClose }: LeaveUnsavedDialogProps) {
  const t = useMessages();
  return (
    <Dialog open={eventId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogTitle className="text-xl">{t.events.dates.unsavedTitle}</DialogTitle>
        <DialogDescription>{t.events.dates.unsavedMessage}</DialogDescription>
        <div className="flex flex-wrap gap-2">
          <DialogClose asChild>
            <Button>{t.common.back}</Button>
          </DialogClose>
          <ButtonLink {...ASKS_ON_ITS_OWN} variant="outline" href={`/events/${eventId}`}>
            {t.events.dates.leaveUnsaved}
          </ButtonLink>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface EventDateLinkProps {
  readonly date: MinistryEvent;
  readonly open: boolean;
  readonly onClick: (click: MouseEvent<HTMLAnchorElement>) => void;
}

function EventDateLink({ date, open, onClick }: EventDateLinkProps) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  const now = useClock()();
  const cancelled = date.status === 'cancelled';
  return (
    <Link
      href={`/events/${date.id}`}
      aria-current={open ? 'page' : undefined}
      {...ASKS_ON_ITS_OWN}
      onClick={onClick}
      className={cn(
        'flex h-full items-center gap-2.5 rounded-xl border p-2 pe-3.5 text-sm no-underline',
        open
          ? 'border-primary bg-secondary text-secondary-foreground'
          : 'border-border bg-card text-foreground hover:bg-accent',
      )}
    >
      <span className="sr-only">{formatDate(date.startsAt, date.timezone, date.endDate)}</span>
      <CalendarPage
        date={dateParts(date.startsAt, date.timezone, date.endDate)}
        size="row"
        tone={cancelled ? 'past' : TONES[eventPhase(date, now)]}
      />
      <span className="grid justify-items-start gap-1">
        <span className={cn('font-semibold', cancelled && 'line-through')}>
          {formatEventTime(date.startsAt, date.timezone, t)}
        </span>
        {cancelled && <span className="badge badge-danger">{t.eventStatuses.cancelled}</span>}
      </span>
    </Link>
  );
}
