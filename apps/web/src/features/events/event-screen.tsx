'use client';

import { queryKeys } from '@missa/api-client';
import { followsLiturgicalCalendar, isEventEditable } from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import {
  useFormatEventDate,
  formatEventHours,
  localDateOf,
  useActiveMinistry,
  useApi,
  useEvent,
  useLiturgicalDay,
  useEventPermissions,
  useFeatures,
  useFinishEvent,
  useMessages,
} from '@missa/app-core';
import { DownloadControl } from '../downloads/download-control';
import { LiturgicalDaySummary } from '../liturgy/liturgical-day';
import { SetlistSection } from '../setlists/setlist-section';
import { CancelEventDialog } from './cancel-event-dialog';
import { FinishEventDialog } from './finish-event-dialog';
import { TransferEvent } from './transfer-event';

export function EventScreen({
  eventId,
  playlistId,
}: {
  eventId: string;
  /** Playlist com que o evento acabou de ser criado (BR34). */
  playlistId?: string;
}) {
  const t = useMessages();
  const event = useEvent(eventId);
  if (event.isPending) return <LoadingState label={t.events.loading} />;
  if (event.isError) {
    return <ErrorState error={event.error} onRetry={() => void event.refetch()} />;
  }
  return <EventDetails eventId={eventId} event={event.data} playlistId={playlistId} />;
}

type Loaded = NonNullable<ReturnType<typeof useEvent>['data']>;

function EventDetails({
  eventId,
  event,
  playlistId,
}: {
  eventId: string;
  event: Loaded;
  playlistId: string | undefined;
}) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  const api = useApi();
  const queryClient = useQueryClient();
  const { active } = useActiveMinistry();
  const date = localDateOf(event.startsAt, event.timezone);
  const features = useFeatures();
  const day = useLiturgicalDay(
    features.liturgy && followsLiturgicalCalendar(event.type) ? date : null,
  );
  const { ministryName, canManageEvents, isPersonalSpace } = useEventPermissions(event.ministryId);
  const setlist = useQuery({
    queryKey: queryKeys.setlist(eventId),
    queryFn: () => api.setlists.get(eventId),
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
  const published = setlist.data?.published ?? null;

  return (
    <article className="grid gap-8">
      <div>
        <PageHeader
          eyebrow={ministryName ?? active?.ministry.name}
          title={event.title}
          description={
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{formatDate(event.startsAt, event.timezone, event.endDate)}</span>
              <span>{formatEventHours(event.startsAt, event.timezone, event.endTime, t)}</span>
              <span>{event.location}</span>
              <span>{t.eventTypes[event.type]}</span>
              {cancelled && <span className="badge badge-danger">{t.eventStatuses.cancelled}</span>}
            </div>
          }
          actions={
            <>
              {published && (
                <ButtonLink href={`/play/${eventId}`}>{t.events.openMusician}</ButtonLink>
              )}
              <TransferEvent event={event} />
              {canManageEvents && isEventEditable(event) && (
                <>
                  <ButtonLink variant="outline" href={`/events/${eventId}/edit`}>
                    {t.events.edit}
                  </ButtonLink>
                  {finishing.canFinish && (
                    <FinishEventDialog onConfirm={() => void finishing.finish()} />
                  )}
                  <CancelEventDialog onConfirm={() => cancel.mutate()} />
                </>
              )}
            </>
          }
        />
        {cancel.isError && <ErrorState error={cancel.error} />}
        {finishing.error && <ErrorState error={finishing.error} />}
        {day.isSuccess && <LiturgicalDaySummary day={day.data} />}
      </div>
      {published && features.downloads && (
        <DownloadControl eventId={eventId} publishedRevision={published.number} />
      )}
      {features.setlists && (
        <SetlistSection
          key={event.ministryId}
          eventId={eventId}
          eventType={event.type}
          reuseMinistryId={isEventEditable(event) ? event.ministryId : undefined}
          date={date}
          alone={isPersonalSpace}
          {...(playlistId ? { playlistId } : {})}
        />
      )}
    </article>
  );
}
