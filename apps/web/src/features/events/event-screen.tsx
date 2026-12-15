'use client';

import { queryKeys } from '@missa/api-client';
import {
  eventPhase,
  followsLiturgicalCalendar,
  isEventEditable,
  seriesIdOf,
  type MinistryEvent,
} from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ban, CalendarPlus, Clock, MapPin, Music, Pencil, Send, Tag } from 'lucide-react';
import { useState } from 'react';
import { ActionMenu, ActionMenuItem } from '../../components/action-menu';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import {
  formatEventHours,
  formatEventTime,
  localDateOf,
  useActiveMinistry,
  useAddEventDate,
  useApi,
  useClock,
  useEvent,
  useEventDateParts,
  useEventDates,
  useEventPermissions,
  useEventTransfer,
  useFeatures,
  useFinishEvent,
  useFormatEventDate,
  useLiturgicalDay,
  useMessages,
} from '@missa/app-core';
import { DownloadControl } from '../downloads/download-control';
import { LiturgicalDaySummary } from '../liturgy/liturgical-day';
import { playPathOf } from '../musician-mode/play-path';
import { SetlistSection } from '../setlists/setlist-section';
import { AddEventDateDialog } from './add-event-date';
import { SetlistShareSection } from '../shared-setlists/setlist-share-section';
import { CalendarPage } from './calendar-page';
import { CancelEventDialog } from './cancel-event-dialog';
import { EventDates } from './event-dates';
import { FinishEventDialog } from './finish-event-dialog';
import { TransferEventDialog } from './transfer-event';

export function EventScreen({
  eventId,
  playlistId,
  sharedCode,
}: {
  eventId: string;
  /** Playlist com que o evento acabou de ser criado (BR34). */
  playlistId?: string;
  /** Link de repertório com que o evento acabou de ser criado (BR40). */
  sharedCode?: string;
}) {
  const t = useMessages();
  const event = useEvent(eventId);
  if (event.isPending) return <LoadingState label={t.events.loading} />;
  if (event.isError) {
    return <ErrorState error={event.error} onRetry={() => void event.refetch()} />;
  }
  return (
    <EventDetails
      eventId={eventId}
      event={event.data}
      playlistId={playlistId}
      sharedCode={sharedCode}
    />
  );
}

type Loaded = NonNullable<ReturnType<typeof useEvent>['data']>;

type EventDialog = 'add-date' | 'transfer' | 'cancel';

/** Repetir, transferir e cancelar ficam atrás das reticências: são menos usados que editar. */
function MoreEventActions({
  event,
  addition,
  manages,
  repeats,
  onCancel,
}: {
  event: MinistryEvent;
  addition: ReturnType<typeof useAddEventDate>;
  manages: boolean;
  repeats: boolean;
  onCancel: () => void;
}) {
  const t = useMessages();
  const transfer = useEventTransfer(event);
  const [dialog, setDialog] = useState<EventDialog | null>(null);
  const canTransfer = transfer.destinations.length > 0;
  const closeOn = (which: EventDialog) => (open: boolean) => setDialog(open ? which : null);
  return (
    <>
      {(canTransfer || manages) && (
        <ActionMenu label={t.events.moreActions} variant="outline">
          {manages && (
            <ActionMenuItem
              icon={<CalendarPlus aria-hidden />}
              onSelect={() => setDialog('add-date')}
            >
              {t.events.dates.add}
            </ActionMenuItem>
          )}
          {canTransfer && (
            <ActionMenuItem icon={<Send aria-hidden />} onSelect={() => setDialog('transfer')}>
              {t.events.transfer}
            </ActionMenuItem>
          )}
          {manages && (
            <ActionMenuItem
              tone="danger"
              icon={<Ban aria-hidden />}
              onSelect={() => setDialog('cancel')}
            >
              {t.events.cancel}
            </ActionMenuItem>
          )}
        </ActionMenu>
      )}
      <AddEventDateDialog
        eventType={event.type}
        addition={addition}
        open={dialog === 'add-date'}
        onOpenChange={closeOn('add-date')}
      />
      <TransferEventDialog
        transfer={transfer}
        repeats={repeats}
        open={dialog === 'transfer'}
        onOpenChange={closeOn('transfer')}
      />
      <CancelEventDialog
        repeats={repeats}
        open={dialog === 'cancel'}
        onOpenChange={closeOn('cancel')}
        onConfirm={onCancel}
      />
      {transfer.mutation.isSuccess && <StatusMessage>{t.events.transferred}</StatusMessage>}
      {transfer.mutation.isError && dialog !== 'transfer' && (
        <ErrorState error={transfer.mutation.error} />
      )}
    </>
  );
}

/** Missa ou ensaio em andamento: o lembrete de finalizar fica à vista de quem coordena. */
function FinishBanner({ event, onFinish }: { event: MinistryEvent; onFinish: () => void }) {
  const t = useMessages();
  return (
    <section
      aria-label={t.events.inProgress}
      className="relative flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-primary bg-secondary py-4 pr-14 pl-5 text-secondary-foreground"
    >
      <span aria-hidden className="ribbon ribbon-small right-5" />
      <p className="text-[15px] font-semibold">
        {t.events.happeningSince(formatEventTime(event.startsAt, event.timezone, t))}
      </p>
      <FinishEventDialog onConfirm={onFinish} />
    </section>
  );
}

function EventDetails({
  eventId,
  event,
  playlistId,
  sharedCode,
}: {
  eventId: string;
  event: Loaded;
  playlistId: string | undefined;
  sharedCode: string | undefined;
}) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  const clock = useClock();
  const api = useApi();
  const queryClient = useQueryClient();
  const { active } = useActiveMinistry();
  const date = localDateOf(event.startsAt, event.timezone);
  const features = useFeatures();
  const day = useLiturgicalDay(
    features.liturgy && followsLiturgicalCalendar(event.type) ? date : null,
  );
  const { ministryName, canManageEvents, isPersonalSpace } = useEventPermissions(event.ministryId);
  const { dates, repeats } = useEventDates(event);
  const addition = useAddEventDate(event);
  const [unsaved, setUnsaved] = useState(false);
  const setlistId = seriesIdOf(event);
  const setlist = useQuery({
    queryKey: queryKeys.setlist(setlistId),
    queryFn: () => api.setlists.get(setlistId),
    enabled: features.setlists,
  });
  const cancel = useMutation({
    mutationFn: () => api.events.cancel(eventId),
    onSuccess: (cancelled) => {
      queryClient.setQueryData(queryKeys.event(eventId), cancelled);
      void queryClient.invalidateQueries({ queryKey: queryKeys.events(event.ministryId) });
    },
  });
  const finishing = useFinishEvent(event);
  const cancelled = event.status === 'cancelled';
  const inProgress = !cancelled && eventPhase(event, clock()) === 'in-progress';
  const manages = canManageEvents && isEventEditable(event);
  const published = setlist.data?.published ?? null;
  const eyebrow = ministryName ?? active?.ministry.name;
  const details = [
    { icon: Clock, text: formatEventHours(event.startsAt, event.timezone, event.endTime, t) },
    { icon: Tag, text: t.eventTypes[event.type] },
    { icon: MapPin, text: event.location },
  ];

  return (
    <article className="grid gap-8">
      <div className="grid gap-5">
        <header className="grid gap-4">
          {eyebrow && <div className="eyebrow">{eyebrow}</div>}
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-4">
            {/* Com menos de 20rem para o título, os botões descem em vez de o espremer. */}
            <div className="grid min-w-0 grow basis-80 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 sm:gap-x-6">
              <CalendarPage
                date={dateParts(event.startsAt, event.timezone, event.endDate)}
                size="card"
                blank={cancelled}
              />
              <div className="grid min-w-0 gap-2 pt-1.5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <h1 className="text-3xl font-extrabold tracking-tight wrap-anywhere md:text-4xl">
                    {event.title}
                  </h1>
                  {inProgress && (
                    <span className="badge badge-success gap-1.5">
                      <span aria-hidden className="size-2 rounded-full bg-current" />
                      {t.events.inProgress}
                    </span>
                  )}
                  {cancelled && (
                    <span className="badge badge-danger">{t.eventStatuses.cancelled}</span>
                  )}
                </div>
                <p className="text-[15px] font-semibold">
                  {formatDate(event.startsAt, event.timezone, event.endDate)}
                </p>
                <ul
                  aria-label={t.events.details}
                  className="flex flex-col gap-1 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-5"
                >
                  {details.map(({ icon: Icon, text }) => (
                    <li key={text} className="flex min-w-0 items-start gap-1.5">
                      <Icon
                        aria-hidden
                        size={16}
                        strokeWidth={1.75}
                        className="mt-0.5 shrink-0 text-primary"
                      />
                      <span className="min-w-0 wrap-anywhere">{text}</span>
                    </li>
                  ))}
                </ul>
                {day.isSuccess && <LiturgicalDaySummary day={day.data} />}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {published && (
                <ButtonLink href={playPathOf(event)}>
                  <Music aria-hidden />
                  {t.events.openMusician}
                </ButtonLink>
              )}
              {manages && (
                <ButtonLink variant="outline" href={`/events/${eventId}/edit`}>
                  <Pencil aria-hidden />
                  {t.events.edit}
                </ButtonLink>
              )}
              <MoreEventActions
                event={event}
                addition={addition}
                manages={manages}
                repeats={repeats}
                onCancel={() => cancel.mutate()}
              />
            </div>
          </div>
          {dates.length > 1 && (
            <EventDates dates={dates} openId={eventId} added={addition.added} unsaved={unsaved} />
          )}
          {published && features.downloads && (
            <DownloadControl eventId={setlistId} publishedRevision={published.number} inline />
          )}
          {/* A pauta: cinco linhas no dourado da paleta, no lugar do traço. */}
          <div aria-hidden className="staff" />
        </header>
        {cancel.isError && <ErrorState error={cancel.error} />}
        {finishing.error && <ErrorState error={finishing.error} />}
        {manages && finishing.canFinish && (
          <FinishBanner event={event} onFinish={() => void finishing.finish()} />
        )}
      </div>
      {features.setlists && (
        <SetlistSection
          key={event.ministryId}
          eventId={eventId}
          setlistId={setlistId}
          shared={repeats}
          onUnsavedChange={setUnsaved}
          eventType={event.type}
          reuseMinistryId={isEventEditable(event) ? event.ministryId : undefined}
          date={date}
          alone={isPersonalSpace}
          {...(playlistId ? { playlistId } : {})}
          {...(sharedCode ? { sharedCode } : {})}
        />
      )}
      {features.setlists && published && !cancelled && (
        <SetlistShareSection eventId={eventId} title={event.title} />
      )}
    </article>
  );
}
