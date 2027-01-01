'use client';

import { queryKeys } from '@missa/api-client';
import {
  eventPhase,
  followsLiturgicalCalendar,
  isEventEditable,
  seriesIdOf,
  type EventRecurrence,
  type MinistryEvent,
  type MomentsType,
} from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  CalendarPlus,
  CalendarX,
  Clock,
  Copy,
  FilePlus2,
  MapPin,
  Music,
  Pencil,
  Repeat,
  Send,
  Share2,
  Shuffle,
  Tag,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ActionMenu, ActionMenuItem } from '../../components/action-menu';
import { ErrorState, LoadingState, StatusMessage } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import {
  describeRecurrence,
  formatEventHours,
  formatEventTime,
  localDateOf,
  preparedEventType,
  useActiveMinistry,
  useAddEventDate,
  useApi,
  useCanInviteTo,
  useClock,
  useEvent,
  useEventDateParts,
  useEventDates,
  useEventPermissions,
  useEventShareMessages,
  useEventSharing,
  useEventTransfer,
  useFeatures,
  useFinishEvent,
  useFormatEventDate,
  useGuestEvents,
  useLiturgicalDay,
  useMessages,
  useRecurrence,
  useRecurrenceChange,
} from '@missa/app-core';
import { LeaveEventButton } from '../event-guests/leave-event-dialog';
import { ShareEventDialog } from '../event-guests/share-event';
import { DownloadControl } from '../downloads/download-control';
import { LiturgicalDaySummary } from '../liturgy/liturgical-day';
import { playPathOf } from '../musician-mode/play-path';
import { useLeaveGuard } from '../setlists/leave-guard';
import { SetlistSection } from '../setlists/setlist-section';
import { RosterSection } from '../rosters/roster-section';
import { AddEventDateDialog } from './add-event-date';
import { SetlistShareSection } from '../shared-setlists/setlist-share-section';
import { CalendarPage } from './calendar-page';
import { CancelEventDialog } from './cancel-event-dialog';
import { EndRecurrenceDialog } from './end-recurrence-dialog';
import { EventDates } from './event-dates';
import { FinishEventDialog } from './finish-event-dialog';
import { TransferEventDialog } from './transfer-event';
import { WarmupSuggestion } from '../warmup/warmup-suggestion';

export function EventScreen({
  eventId,
  playlistId,
  sharedCode,
  sourceEventId,
}: {
  eventId: string;
  /** Playlist com que o evento acabou de ser criado (BR34). */
  playlistId?: string;
  /** Link de repertório com que o evento acabou de ser criado (BR40). */
  sharedCode?: string;
  /** Evento de que este acabou de ser copiado (BR61). */
  sourceEventId?: string;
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
      sourceEventId={sourceEventId}
    />
  );
}

type Loaded = NonNullable<ReturnType<typeof useEvent>['data']>;

type EventDialog = 'share' | 'add-date' | 'transfer' | 'cancel' | 'end-recurrence';

/** Compartilhar, repetir, duplicar, transferir e cancelar ficam atrás das reticências: são menos usados que editar. */
function MoreEventActions({
  event,
  addition,
  manages,
  repeats,
  recurrence,
  prepares,
  onCancel,
  leaveTo,
}: {
  event: MinistryEvent;
  addition: ReturnType<typeof useAddEventDate>;
  manages: boolean;
  repeats: boolean;
  /** A repetição de onde a ocorrência veio, enquanto vale (BR43). */
  recurrence: EventRecurrence | null;
  /** O evento que o ensaio prepara, pelo repertório salvo (BR77). */
  prepares: MomentsType | null;
  onCancel: () => void;
  /** Abre outra tela; com edição não salva, pergunta antes. */
  leaveTo: (path: string) => void;
}) {
  const t = useMessages();
  const transfer = useEventTransfer(event);
  const sharing = useEventSharing(event);
  const canInvite = useCanInviteTo(event);
  const [dialog, setDialog] = useState<EventDialog | null>(null);
  const canTransfer = transfer.destinations.length > 0;
  const closeOn = (which: EventDialog) => (open: boolean) => setDialog(open ? which : null);
  const occurrence = Boolean(event.recurrenceId);
  return (
    <>
      {(canTransfer || manages) && (
        <ActionMenu label={t.events.moreActions} variant="outline">
          {manages && canInvite && (
            <ActionMenuItem
              icon={<Share2 aria-hidden />}
              onSelect={() => {
                setDialog('share');
                sharing.open();
              }}
            >
              {t.eventInvite.share}
            </ActionMenuItem>
          )}
          {manages && recurrence && (
            <ActionMenuItem
              icon={<Repeat aria-hidden />}
              onSelect={() => leaveTo(`/events/${event.id}/recurrence`)}
            >
              {t.events.recurrence.change}
            </ActionMenuItem>
          )}
          {manages && recurrence && (
            <ActionMenuItem
              icon={<CalendarX aria-hidden />}
              onSelect={() => setDialog('end-recurrence')}
            >
              {t.events.recurrence.end}
            </ActionMenuItem>
          )}
          {/* A ocorrência não ganha outras datas (BR43). */}
          {manages && !occurrence && (
            <ActionMenuItem
              icon={<CalendarPlus aria-hidden />}
              onSelect={() => setDialog('add-date')}
            >
              {t.events.dates.add}
            </ActionMenuItem>
          )}
          {manages && (
            <ActionMenuItem
              icon={<Copy aria-hidden />}
              onSelect={() => leaveTo(`/events/new?from=${event.id}`)}
            >
              {t.events.duplicate.action}
            </ActionMenuItem>
          )}
          {manages && prepares && (
            <ActionMenuItem
              icon={<Shuffle aria-hidden />}
              onSelect={() => leaveTo(`/events/${event.id}/conversion`)}
            >
              {t.events.conversion.convert[prepares]}
            </ActionMenuItem>
          )}
          {manages && prepares && (
            <ActionMenuItem
              icon={<FilePlus2 aria-hidden />}
              onSelect={() => leaveTo(`/events/new?rehearsal=${event.id}`)}
            >
              {t.events.conversion.create[prepares]}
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
      <ShareEventDialog
        event={event}
        sharing={sharing}
        open={dialog === 'share'}
        onOpenChange={closeOn('share')}
      />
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
        // A ocorrência de uma repetição também é cancelada sozinha (BR43).
        repeats={repeats || occurrence}
        open={dialog === 'cancel'}
        onOpenChange={closeOn('cancel')}
        onConfirm={onCancel}
      />
      {recurrence && (
        <EndRecurrence
          event={event}
          recurrence={recurrence}
          open={dialog === 'end-recurrence'}
          onOpenChange={closeOn('end-recurrence')}
        />
      )}
      {transfer.mutation.isSuccess && <StatusMessage>{t.events.transferred}</StatusMessage>}
      {transfer.mutation.isError && dialog !== 'transfer' && (
        <ErrorState error={transfer.mutation.error} />
      )}
    </>
  );
}

/**
 * Encerra a repetição a partir da data aberta. Se ela saiu da agenda, a tela volta à lista; se
 * ficou como evento avulso, diz quantas ficaram.
 */
function EndRecurrence({
  event,
  recurrence,
  open,
  onOpenChange,
}: {
  event: MinistryEvent;
  recurrence: EventRecurrence;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useMessages();
  const router = useRouter();
  const ending = useRecurrenceChange(event, recurrence);
  const [released, setReleased] = useState<number | null>(null);
  return (
    <>
      <EndRecurrenceDialog
        fromDate={ending.fromDate}
        open={open}
        onOpenChange={onOpenChange}
        pending={ending.pending}
        failure={ending.failure}
        onConfirm={async () => {
          const result = await ending.end();
          if (result && !result.kept) router.push('/events');
          if (result?.kept) setReleased(result.releasedCount);
          return result;
        }}
      />
      {released !== null && (
        <StatusMessage>
          {t.events.recurrence.ended} {released > 0 && t.events.recurrence.released(released)}
        </StatusMessage>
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
  sourceEventId,
}: {
  eventId: string;
  event: Loaded;
  playlistId: string | undefined;
  sharedCode: string | undefined;
  sourceEventId: string | undefined;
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
  const shareMessages = useEventShareMessages();
  const addition = useAddEventDate(event);
  const recurrence = useRecurrence(event.recurrenceId);
  const [unsaved, setUnsaved] = useState(false);
  const leaveGuard = useLeaveGuard(unsaved);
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
  const phase = eventPhase(event, clock());
  const inProgress = !cancelled && phase === 'in-progress';
  const manages = canManageEvents && isEventEditable(event);
  const published = setlist.data?.published ?? null;
  // O convidado não é do ministério: vê quem o convidou no lugar do nome dele (BR62).
  const host = useGuestEvents().hostOf(eventId);
  const eyebrow = host
    ? t.eventInvite.hostedBy(host.name)
    : (ministryName ?? active?.ministry.name);
  const details = [
    { icon: Clock, text: formatEventHours(event.startsAt, event.timezone, event.endTime, t) },
    { icon: Tag, text: t.eventTypes[event.type] },
    { icon: MapPin, text: event.location },
    ...(recurrence.data ? [{ icon: Repeat, text: describeRecurrence(recurrence.data, t) }] : []),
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
                recurrence={recurrence.data?.endedAt === null ? recurrence.data : null}
                // Com edição por salvar, o servidor ainda não sabe o que a tela mostra.
                prepares={unsaved ? null : preparedEventType(event, setlist.data)}
                onCancel={() => cancel.mutate()}
                leaveTo={leaveGuard.leaveTo}
              />
              {host && <LeaveEventButton eventId={eventId} />}
            </div>
          </div>
          {host && <p className="notice">{t.eventInvite.guestNotice}</p>}
          {dates.length > 1 && (
            <EventDates dates={dates} openId={eventId} added={addition.added} unsaved={unsaved} />
          )}
          {/* Depois do evento, a cópia sem internet não tem mais para que servir. */}
          {published && features.downloads && phase !== 'past' && (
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
        <WarmupSuggestion events={[event]} />
      </div>
      {/* No espaço pessoal só há uma pessoa. */}
      {!isPersonalSpace && ministryName && <RosterSection event={event} />}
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
          {...(sourceEventId ? { sourceEventId } : {})}
        />
      )}
      {features.setlists && published && !cancelled && !host && (
        <SetlistShareSection eventId={eventId} message={shareMessages.setlist(event)} />
      )}
      {leaveGuard.question}
    </article>
  );
}
