import { queryKeys } from '@missa/api-client';
import {
  localDateOf,
  useApi,
  useEvent,
  useEventPermissions,
  useFeatures,
  useLiturgicalDay,
} from '@missa/app-core';
import { eventStatusLabels, isEventEditable, type MinistryEvent } from '@missa/domain';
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
import { describeEvent } from './event-list';

export function EventScreen({ eventId }: { eventId: string }) {
  const event = useEvent(eventId);
  if (event.data) return <EventDetails event={event.data} />;
  return (
    <Screen title="Evento" back>
      {event.isError ? (
        <ErrorState error={event.error} onRetry={() => void event.refetch()} />
      ) : (
        <LoadingState label="Carregando evento" />
      )}
    </Screen>
  );
}

function EventDetails({ event }: { event: MinistryEvent }) {
  const api = useApi();
  const router = useRouter();
  const queryClient = useQueryClient();
  const date = localDateOf(event.startsAt, event.timezone);
  const features = useFeatures();
  const day = useLiturgicalDay(features.liturgy ? date : null);
  const { ministryName, canManageEvents } = useEventPermissions(event.ministryId);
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
  const cancelled = event.status === 'cancelled';
  const published = setlist.data?.published ?? null;

  return (
    <Screen title={event.title} eyebrow={ministryName} back>
      <Muted>{describeEvent(event)}</Muted>
      <Muted>{event.location}</Muted>
      {cancelled && <Badge label={eventStatusLabels.cancelled} tone="danger" />}
      {day.isSuccess && <LiturgicalDaySummary day={day.data} />}
      {published && (
        <>
          <Button label="Abrir modo músico" onPress={() => router.push(`/play/${event.id}`)} />
          {features.downloads && (
            <DownloadControl eventId={event.id} publishedRevision={published.number} />
          )}
        </>
      )}
      {features.setlists ? (
        <SetlistSection eventId={event.id} eventType={event.type} date={date} />
      ) : (
        <Muted>Repertório, cifras e calendário ainda não estão disponíveis nesta versão.</Muted>
      )}
      {cancel.isError && <ErrorState error={cancel.error} />}
      {canManageEvents && isEventEditable(event) && (
        <>
          <Button
            label="Editar evento"
            variant="outline"
            onPress={() => router.push(`/events/${event.id}/edit`)}
          />
          <ConfirmButton
            label="Cancelar evento"
            variant="ghost"
            title="Cancelar evento"
            message="O evento continua na lista como cancelado."
            confirmLabel="Confirmar cancelamento"
            confirmVariant="destructive"
            onConfirm={() => cancel.mutate()}
          />
        </>
      )}
    </Screen>
  );
}
