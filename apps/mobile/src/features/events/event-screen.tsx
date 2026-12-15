import { queryKeys } from '@missa/api-client';
import {
  localDateOf,
  useApi,
  useEvent,
  useEventPermissions,
  useFeatures,
  useFinishEvent,
  useLiturgicalDay,
  useMessages,
} from '@missa/app-core';
import { followsLiturgicalCalendar, isEventEditable, type MinistryEvent } from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Muted } from '../../ui/text';
import { LiturgicalDaySummary } from '../calendar/liturgical-day';
import { DownloadControl } from '../downloads/download-control';
import { SetlistSection } from '../setlists/setlist-section';
import { SetlistShareSection } from '../shared-setlists/setlist-share-section';
import { useDescribeEvent } from './event-list';
import { TransferEvent } from './transfer-event';

export function EventScreen({
  eventId,
  playlistId,
  sharedCode,
}: {
  eventId: string;
  /** Playlist com que o evento acabou de ser criado (BR34). */
  playlistId?: string;
  /** Link de repertório com que o evento acabou de ser criado (BR39). */
  sharedCode?: string;
}) {
  const t = useMessages();
  const event = useEvent(eventId);
  if (event.data) {
    return <EventDetails event={event.data} playlistId={playlistId} sharedCode={sharedCode} />;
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

function EventDetails({
  event,
  playlistId,
  sharedCode,
}: {
  event: MinistryEvent;
  playlistId: string | undefined;
  sharedCode: string | undefined;
}) {
  const t = useMessages();
  const api = useApi();
  const router = useRouter();
  const describeEvent = useDescribeEvent();
  const queryClient = useQueryClient();
  const date = localDateOf(event.startsAt, event.timezone);
  const features = useFeatures();
  const day = useLiturgicalDay(
    features.liturgy && followsLiturgicalCalendar(event.type) ? date : null,
  );
  const { ministryName, canManageEvents, isPersonalSpace } = useEventPermissions(event.ministryId);
  const setlist = useQuery({
    queryKey: queryKeys.setlist(event.id),
    queryFn: () => api.setlists.get(event.id),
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
  const published = setlist.data?.published ?? null;

  return (
    <Screen title={event.title} eyebrow={ministryName} back>
      <Muted>{describeEvent(event)}</Muted>
      <Muted>{event.location}</Muted>
      {cancelled && <Badge label={t.eventStatuses.cancelled} tone="danger" />}
      {day.isSuccess && <LiturgicalDaySummary day={day.data} />}
      {published && (
        <>
          <Button label={t.events.openMusician} onPress={() => router.push(`/play/${event.id}`)} />
          {features.downloads && (
            <DownloadControl eventId={event.id} publishedRevision={published.number} />
          )}
        </>
      )}
      {features.setlists && (
        <SetlistSection
          key={event.ministryId}
          eventId={event.id}
          eventType={event.type}
          reuseMinistryId={isEventEditable(event) ? event.ministryId : undefined}
          date={date}
          alone={isPersonalSpace}
          {...(playlistId ? { playlistId } : {})}
          {...(sharedCode ? { sharedCode } : {})}
        />
      )}
      {features.setlists && published && !cancelled && (
        <SetlistShareSection eventId={event.id} title={event.title} />
      )}
      <TransferEvent event={event} />
      {cancel.isError && <ErrorState error={cancel.error} />}
      {finishing.error && <ErrorState error={finishing.error} />}
      {canManageEvents && isEventEditable(event) && (
        <>
          <Button
            label={t.events.edit}
            variant="outline"
            onPress={() => router.push(`/events/${event.id}/edit`)}
          />
          {finishing.canFinish && (
            <ConfirmButton
              label={t.events.finish}
              variant="outline"
              title={t.events.finish}
              message={t.events.finishNote}
              confirmLabel={t.events.confirmFinish}
              onConfirm={() => void finishing.finish()}
            />
          )}
          <ConfirmButton
            label={t.events.cancel}
            variant="ghost"
            title={t.events.cancel}
            message={t.events.staysCancelled}
            confirmLabel={t.events.confirmCancel}
            confirmVariant="destructive"
            onConfirm={() => cancel.mutate()}
          />
        </>
      )}
    </Screen>
  );
}
