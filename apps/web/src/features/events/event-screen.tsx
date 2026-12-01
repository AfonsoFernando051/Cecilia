'use client';

import { queryKeys } from '@missa/api-client';
import { eventStatusLabels, eventTypeLabels, memberCan } from '@missa/domain';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { useApi } from '../../providers/data-provider';
import { DownloadControl } from '../downloads/download-control';
import { LiturgicalDaySummary } from '../liturgy/liturgical-day';
import { useActiveMinistry } from '../ministries/active-ministry';
import { useSession } from '../session/session';
import { SetlistSection } from '../setlists/setlist-section';
import { CancelEventDialog } from './cancel-event-dialog';
import { formatEventDate, formatEventTime, localDateOf } from './event-format';
import { useEvent, useLiturgicalDay } from './queries';

export function EventScreen({ eventId }: { eventId: string }) {
  const event = useEvent(eventId);
  if (event.isPending) return <LoadingState label="Carregando evento" />;
  if (event.isError) {
    return <ErrorState error={event.error} onRetry={() => void event.refetch()} />;
  }
  return <EventDetails eventId={eventId} event={event.data} />;
}

type Loaded = NonNullable<ReturnType<typeof useEvent>['data']>;

function useEventPermissions(ministryId: string) {
  const api = useApi();
  const { user } = useSession();
  const detail = useQuery({
    queryKey: queryKeys.ministry(ministryId),
    queryFn: () => api.ministries.get(ministryId),
  });
  const member = detail.data?.members.find((m) => m.userId === user?.id);
  // Apenas para UX: o servidor decide o acesso em cada operação.
  return {
    ministryName: detail.data?.ministry.name,
    canManageEvents: memberCan(member, detail.data?.roles ?? [], 'manage_events'),
  };
}

function EventDetails({ eventId, event }: { eventId: string; event: Loaded }) {
  const api = useApi();
  const queryClient = useQueryClient();
  const { active } = useActiveMinistry();
  const date = localDateOf(event.startsAt, event.timezone);
  const day = useLiturgicalDay(date);
  const { ministryName, canManageEvents } = useEventPermissions(event.ministryId);
  const setlist = useQuery({
    queryKey: queryKeys.setlist(eventId),
    queryFn: () => api.setlists.get(eventId),
  });
  const cancel = useMutation({
    mutationFn: () => api.events.cancel(eventId),
    onSuccess: (cancelled) => {
      queryClient.setQueryData(queryKeys.event(eventId), cancelled);
      void queryClient.invalidateQueries({ queryKey: queryKeys.events(event.ministryId) });
    },
  });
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
              <span className="capitalize">{formatEventDate(event.startsAt, event.timezone)}</span>
              <span>{formatEventTime(event.startsAt, event.timezone)}</span>
              <span>{event.location}</span>
              <span>{eventTypeLabels[event.type]}</span>
              {cancelled && (
                <span className="badge badge-danger">{eventStatusLabels.cancelled}</span>
              )}
            </div>
          }
          actions={
            <>
              {published && <ButtonLink href={`/play/${eventId}`}>Abrir modo músico</ButtonLink>}
              {canManageEvents && !cancelled && (
                <CancelEventDialog onConfirm={() => cancel.mutate()} />
              )}
            </>
          }
        />
        {cancel.isError && <ErrorState error={cancel.error} />}
        {day.isSuccess && <LiturgicalDaySummary day={day.data} />}
      </div>
      {published && <DownloadControl eventId={eventId} publishedRevision={published.number} />}
      <SetlistSection eventId={eventId} eventType={event.type} date={date} />
    </article>
  );
}
