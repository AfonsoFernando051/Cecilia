'use client';

import { queryKeys } from '@missa/api-client';
import { useQueries } from '@tanstack/react-query';
import Link from 'next/link';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import { useApi } from '../../providers/data-provider';
import { formatEventDate } from '../events/event-format';
import { useMinistryEvents } from '../events/queries';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { DownloadControl } from './download-control';
import { useDownloads } from './downloads';

export function DownloadsScreen() {
  return <MinistryScope>{(scope) => <DownloadsContent {...scope} />}</MinistryScope>;
}

function DownloadsContent({ ministry }: MinistryContextValue) {
  const api = useApi();
  const downloads = useDownloads();
  const events = useMinistryEvents(ministry.ministry.id);
  const scheduled = (events.data ?? []).filter((event) => event.status === 'scheduled');
  const setlists = useQueries({
    queries: scheduled.map((event) => ({
      queryKey: queryKeys.setlist(event.id),
      queryFn: () => api.setlists.get(event.id),
    })),
  });
  const published = scheduled.flatMap((event, index) => {
    const revision = setlists[index]?.data?.published;
    return revision ? [{ event, revision: revision.number }] : [];
  });
  const loading = events.isPending || setlists.some((query) => query.isPending);
  const hasCopies = Object.values(downloads.states).some(
    (state) => state.status !== 'not_downloaded' && state.current !== null,
  );

  return (
    <>
      <PageHeader
        eyebrow={ministry.ministry.name}
        title="Downloads"
        description={
          <p className="flex flex-wrap items-center gap-2">
            <MockBadge label="Simulado" />
            As cópias ficam na memória desta aba e somem ao recarregar. O offline real vem depois.
          </p>
        }
        actions={
          hasCopies && (
            <Button variant="outline" onClick={() => void downloads.clearAll()}>
              Remover todos os downloads
            </Button>
          )
        }
      />
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      {loading && !events.isError && <LoadingState />}
      {!loading && events.isSuccess && published.length === 0 && (
        <EmptyState
          title="Nada para baixar ainda"
          message="Quando um repertório for publicado, ele aparece aqui."
        />
      )}
      {published.length > 0 && (
        <ul aria-label="Repertórios publicados" className="panel divided px-4">
          {published.map(({ event, revision }) => (
            <li key={event.id} className="grid gap-2 py-4">
              <p>
                <Link href={`/events/${event.id}`} className="font-semibold">
                  {event.title}
                </Link>{' '}
                <span className="text-sm text-muted-foreground">
                  · {formatEventDate(event.startsAt, event.timezone)}
                </span>
              </p>
              <DownloadControl eventId={event.id} publishedRevision={revision} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
