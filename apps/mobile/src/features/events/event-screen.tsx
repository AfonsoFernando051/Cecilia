import { queryKeys } from '@missa/api-client';
import {
  describeRecurrence,
  formatDayAndMonth,
  formatEventHours,
  formatEventTime,
  localDateOf,
  preparedEventType,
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
import {
  eventPhase,
  followsLiturgicalCalendar,
  isEventEditable,
  seriesIdOf,
  type EventRecurrence,
  type MinistryEvent,
} from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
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
} from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { fonts, useTheme } from '../../theme/theme';
import { ActionSheetButton, type SheetAction } from '../../ui/action-sheet';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ConfirmButton, ConfirmDialog } from '../../ui/confirm-dialog';
import { Ribbon } from '../../ui/ribbon';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState, StatusMessage } from '../../ui/states';
import { Body, Muted } from '../../ui/text';
import { LiturgicalDaySummary } from '../calendar/liturgical-day';
import { LeaveEvent } from '../event-guests/leave-event';
import { ShareEventSheet } from '../event-guests/share-event';
import { DownloadControl } from '../downloads/download-control';
import { SetlistSection } from '../setlists/setlist-section';
import { SetlistShareSection } from '../shared-setlists/setlist-share-section';
import { RosterSection } from '../rosters/roster-section';
import { AddEventDate } from './add-event-date';
import { CalendarPage } from './calendar-page';
import { EventDates } from './event-dates';
import { TransferEvent } from './transfer-event';
import { useConfirmLeaving } from './use-confirm-leaving';
import { VocalSuggestion } from '../vocal/vocal-suggestion';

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
  if (event.data) {
    return (
      <EventDetails
        event={event.data}
        playlistId={playlistId}
        sharedCode={sharedCode}
        sourceEventId={sourceEventId}
      />
    );
  }
  return (
    <Screen title={t.events.one} back>
      {event.isError ? (
        <ErrorState error={event.error} onRetry={() => void event.refetch()} />
      ) : (
        <LoadingState label={t.events.loading} />
      )}
    </Screen>
  );
}

/** O que abre na própria tela, abaixo das ações. */
type EventPanel = 'add-date' | 'transfer';
/** O que pede confirmação antes. */
type EventDialog = 'cancel' | 'end-recurrence';

function EventDetails({
  event,
  playlistId,
  sharedCode,
  sourceEventId,
}: {
  event: MinistryEvent;
  playlistId: string | undefined;
  sharedCode: string | undefined;
  sourceEventId: string | undefined;
}) {
  const t = useMessages();
  const api = useApi();
  const router = useRouter();
  const clock = useClock();
  const { spacing } = useTheme();
  const queryClient = useQueryClient();
  const date = localDateOf(event.startsAt, event.timezone);
  const features = useFeatures();
  const day = useLiturgicalDay(
    features.liturgy && followsLiturgicalCalendar(event.type) ? date : null,
  );
  const { ministryName, canManageEvents, isPersonalSpace } = useEventPermissions(event.ministryId);
  const { dates, repeats } = useEventDates(event);
  const shareMessages = useEventShareMessages();
  const recurrence = useRecurrence(event.recurrenceId);
  const activeRecurrence = recurrence.data?.endedAt === null ? recurrence.data : null;
  const addition = useAddEventDate(event);
  const transfer = useEventTransfer(event);
  const sharing = useEventSharing(event);
  const canInvite = useCanInviteTo(event);
  const [inviting, setInviting] = useState(false);
  // O convidado não é do ministério: vê quem o convidou no lugar do nome dele (BR62).
  const host = useGuestEvents().hostOf(event.id);
  const [panel, setPanel] = useState<EventPanel | null>(null);
  const [dialog, setDialog] = useState<EventDialog | null>(null);
  const [unsaved, setUnsaved] = useState(false);
  useConfirmLeaving(unsaved);
  const setlistId = seriesIdOf(event);
  const setlist = useQuery({
    queryKey: queryKeys.setlist(setlistId),
    queryFn: () => api.setlists.get(setlistId),
    enabled: features.setlists,
  });
  const cancel = useMutation({
    mutationFn: () => api.events.cancel(event.id),
    onSuccess: (cancelled) => {
      queryClient.setQueryData(queryKeys.event(event.id), cancelled);
      void queryClient.invalidateQueries({ queryKey: queryKeys.events(event.ministryId) });
    },
  });
  const finishing = useFinishEvent(event);
  const cancelled = event.status === 'cancelled';
  const phase = eventPhase(event, clock());
  const inProgress = !cancelled && phase === 'in-progress';
  const manages = canManageEvents && isEventEditable(event);
  const published = setlist.data?.published ?? null;
  const words = t.events.recurrence;
  // Com edição por salvar, o servidor ainda não sabe o que a tela mostra (BR77).
  const prepares = unsaved ? null : preparedEventType(event, setlist.data);
  const actions: SheetAction[] = [
    ...(manages && canInvite
      ? [
          {
            label: t.eventInvite.share,
            icon: Share2,
            onSelect: () => {
              setInviting(true);
              sharing.open();
            },
          },
        ]
      : []),
    ...(manages && activeRecurrence
      ? [
          {
            label: words.change,
            icon: Repeat,
            onSelect: () => router.push(`/events/${event.id}/recurrence`),
          },
          { label: words.end, icon: CalendarX, onSelect: () => setDialog('end-recurrence') },
        ]
      : []),
    // A ocorrência não ganha outras datas; muda com a repetição (BR43).
    ...(manages && !event.recurrenceId
      ? [
          {
            label: t.events.dates.add,
            icon: CalendarPlus,
            onSelect: () => {
              addition.reset();
              setPanel('add-date');
            },
          },
        ]
      : []),
    ...(manages
      ? [
          {
            label: t.events.duplicate.action,
            icon: Copy,
            onSelect: () => router.push(`/events/new?from=${event.id}`),
          },
        ]
      : []),
    ...(manages && prepares
      ? [
          {
            label: t.events.conversion.convert[prepares],
            icon: Shuffle,
            onSelect: () => router.push(`/events/${event.id}/conversion`),
          },
          {
            label: t.events.conversion.create[prepares],
            icon: FilePlus2,
            onSelect: () => router.push(`/events/new?rehearsal=${event.id}`),
          },
        ]
      : []),
    ...(transfer.destinations.length > 0
      ? [
          {
            label: t.events.transfer,
            icon: Send,
            onSelect: () => {
              transfer.mutation.reset();
              setPanel('transfer');
            },
          },
        ]
      : []),
    ...(manages
      ? [{ label: t.events.cancel, icon: Ban, danger: true, onSelect: () => setDialog('cancel') }]
      : []),
  ];

  return (
    <Screen
      title={event.title}
      eyebrow={host ? t.eventInvite.hostedBy(host.name) : ministryName}
      back
    >
      <EventHeader event={event} inProgress={inProgress} recurrence={recurrence.data ?? null} />
      {day.isSuccess && <LiturgicalDaySummary day={day.data} />}
      {(published || manages || actions.length > 0) && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
          {published && (
            <Button
              label={t.events.openMusician}
              icon={Music}
              onPress={() => router.push(`/play/${setlistId}`)}
            />
          )}
          {manages && (
            <Button
              label={t.events.edit}
              variant="outline"
              icon={Pencil}
              onPress={() => router.push(`/events/${event.id}/edit`)}
            />
          )}
          {actions.length > 0 && (
            <ActionSheetButton label={t.events.moreActions} actions={actions} />
          )}
        </View>
      )}
      {host && <Muted>{t.eventInvite.guestNotice}</Muted>}
      {host && <LeaveEvent eventId={event.id} />}
      {inviting && (
        <ShareEventSheet event={event} sharing={sharing} onClose={() => setInviting(false)} />
      )}
      {panel === 'add-date' && (
        <AddEventDate event={event} addition={addition} onClose={() => setPanel(null)} />
      )}
      {panel === 'transfer' && (
        <TransferEvent transfer={transfer} repeats={repeats} onClose={() => setPanel(null)} />
      )}
      {transfer.mutation.isSuccess && <StatusMessage>{t.events.transferred}</StatusMessage>}
      {transfer.mutation.isError && panel !== 'transfer' && (
        <ErrorState error={transfer.mutation.error} />
      )}
      {addition.added && dates.length < 2 && <StatusMessage>{t.events.dates.added}</StatusMessage>}
      {dates.length > 1 && (
        <EventDates dates={dates} openId={event.id} added={addition.added} unsaved={unsaved} />
      )}
      {/* Depois do evento, a cópia sem internet não tem mais para que servir. */}
      {published && features.downloads && phase !== 'past' && (
        <DownloadControl eventId={setlistId} publishedRevision={published.number} inline />
      )}
      {cancel.isError && <ErrorState error={cancel.error} />}
      {finishing.error && <ErrorState error={finishing.error} />}
      {manages && finishing.canFinish && (
        <FinishBanner event={event} onFinish={() => void finishing.finish()} />
      )}
      <VocalSuggestion events={[event]} />
      {activeRecurrence && (
        <EndRecurrence
          event={event}
          recurrence={activeRecurrence}
          open={dialog === 'end-recurrence'}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog === 'cancel' && (
        <ConfirmDialog
          title={t.events.cancel}
          // A ocorrência de uma repetição também é cancelada sozinha (BR43).
          message={
            repeats || event.recurrenceId ? t.events.dates.cancelsOnlyThis : t.events.staysCancelled
          }
          confirmLabel={t.events.confirmCancel}
          confirmVariant="destructive"
          onConfirm={() => cancel.mutate()}
          onClose={() => setDialog(null)}
        />
      )}
      {/* No espaço pessoal só há uma pessoa. */}
      {!isPersonalSpace && ministryName && <RosterSection event={event} />}
      {features.setlists && (
        <SetlistSection
          key={event.ministryId}
          eventId={event.id}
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
        <SetlistShareSection eventId={event.id} message={shareMessages.setlist(event)} />
      )}
    </Screen>
  );
}

interface EventHeaderProps {
  readonly event: MinistryEvent;
  readonly inProgress: boolean;
  readonly recurrence: EventRecurrence | null;
}

/** A folhinha, o estado, a data por extenso e os detalhes; o título fica no topo da tela. */
function EventHeader({ event, inProgress, recurrence }: EventHeaderProps) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const dateParts = useEventDateParts();
  const { colors, spacing } = useTheme();
  const cancelled = event.status === 'cancelled';
  const details = [
    { icon: Clock, text: formatEventHours(event.startsAt, event.timezone, event.endTime, t) },
    { icon: Tag, text: t.eventTypes[event.type] },
    { icon: MapPin, text: event.location },
    ...(recurrence ? [{ icon: Repeat, text: describeRecurrence(recurrence, t) }] : []),
  ];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing[4] }}>
      <CalendarPage
        date={dateParts(event.startsAt, event.timezone, event.endDate)}
        size="card"
        blank={cancelled}
      />
      <View style={{ flex: 1, gap: spacing[2], paddingTop: spacing[1] }}>
        {(inProgress || cancelled) && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] }}>
            {inProgress && <Badge label={t.events.inProgress} tone="success" />}
            {cancelled && <Badge label={t.eventStatuses.cancelled} tone="danger" />}
          </View>
        )}
        <Body style={{ fontFamily: fonts.bold, fontSize: 15 }}>
          {formatDate(event.startsAt, event.timezone, event.endDate)}
        </Body>
        <View testID="event-details" style={{ gap: spacing[1] }}>
          {details.map(({ icon: Icon, text }) => (
            <View key={text} style={{ flexDirection: 'row', gap: spacing[2] }}>
              <View style={{ paddingTop: 2 }}>
                <Icon size={16} strokeWidth={1.75} color={colors.primary} />
              </View>
              <Body style={{ flex: 1, fontSize: 14, color: colors.mutedForeground }}>{text}</Body>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** Missa ou ensaio em andamento: o lembrete de finalizar fica à vista de quem coordena. */
function FinishBanner({ event, onFinish }: { event: MinistryEvent; onFinish: () => void }) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      testID="finish-banner"
      style={{
        gap: spacing[3],
        padding: spacing[4],
        paddingRight: spacing[10],
        borderWidth: 2,
        borderColor: colors.primary,
        borderRadius: radius.xxl,
        backgroundColor: colors.secondary,
      }}
    >
      <Ribbon size="row" right={spacing[4]} />
      <Body style={{ fontFamily: fonts.bold, fontSize: 15, color: colors.secondaryForeground }}>
        {t.events.happeningSince(formatEventTime(event.startsAt, event.timezone, t))}
      </Body>
      <View style={{ alignSelf: 'flex-start' }}>
        <ConfirmButton
          label={t.events.finish}
          variant="outline"
          title={t.events.finish}
          message={t.events.finishNote}
          confirmLabel={t.events.confirmFinish}
          onConfirm={onFinish}
        />
      </View>
    </View>
  );
}

/**
 * Encerra a repetição a partir da data aberta (BR43). Se ela saiu da agenda ao encerrar, a tela
 * volta à lista; se ficou como evento avulso, diz quantas ficaram.
 */
function EndRecurrence({
  event,
  recurrence,
  open,
  onClose,
}: {
  event: MinistryEvent;
  recurrence: EventRecurrence;
  open: boolean;
  onClose: () => void;
}) {
  const t = useMessages();
  const words = t.events.recurrence;
  const router = useRouter();
  const ending = useRecurrenceChange(event, recurrence);
  const [released, setReleased] = useState<number | null>(null);
  const end = async () => {
    const result = await ending.end();
    if (result && !result.kept) router.replace('/events');
    if (result?.kept) setReleased(result.releasedCount);
  };
  return (
    <>
      {open && (
        <ConfirmDialog
          title={words.endTitle}
          message={words.endFrom(formatDayAndMonth(ending.fromDate, t))}
          confirmLabel={words.confirmEnd}
          confirmVariant="destructive"
          onConfirm={() => void end()}
          onClose={onClose}
        />
      )}
      {ending.failure !== null && <ErrorState error={ending.failure} />}
      {released !== null && (
        <StatusMessage>
          {released > 0 ? `${words.ended} ${words.released(released)}` : words.ended}
        </StatusMessage>
      )}
    </>
  );
}
