'use client';

import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { MockBadge } from '../../components/mock-badge';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button } from '../../components/ui/button';
import {
  useApiMode,
  useDownloads,
  useFormatEventDate,
  useMessages,
  usePublishedSetlists,
} from '@missa/app-core';
import { MinistryScope, type MinistryContextValue } from '../ministries/ministry-scope';
import { DownloadControl } from './download-control';
import { usePersistentStorage } from './use-persistent-storage';

export function DownloadsScreen() {
  return <MinistryScope>{(scope) => <DownloadsContent {...scope} />}</MinistryScope>;
}

function DownloadsContent({ ministry }: MinistryContextValue) {
  const t = useMessages();
  const downloads = useDownloads();
  const formatDate = useFormatEventDate();
  const demo = useApiMode() === 'demo';
  const { setlists, events, isPending } = usePublishedSetlists(ministry.ministry.id);
  const hasCopies = Object.values(downloads.states).some(
    (state) => state.status !== 'not_downloaded' && state.current !== null,
  );
  const persistence = usePersistentStorage(hasCopies && !demo);

  return (
    <>
      <PageHeader
        eyebrow={ministry.ministry.name}
        title={t.navigation.downloads}
        description={
          <p className="flex flex-wrap items-center gap-2">
            {demo ? (
              <>
                <MockBadge label={t.common.simulated} />
                {t.downloads.demoCopiesInTab}
              </>
            ) : (
              t.downloads.keptInBrowser
            )}
          </p>
        }
        actions={
          hasCopies && (
            <Button variant="outline" onClick={() => void downloads.clearAll()}>
              {t.downloads.removeAll}
            </Button>
          )
        }
      />
      {persistence === 'not_persistent' && (
        <p role="status" className="notice notice-warning mb-4 flex items-start gap-2">
          <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0" />
          {t.downloads.mayBeErased}
        </p>
      )}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      {isPending && !events.isError && <LoadingState />}
      {!isPending && events.isSuccess && setlists.length === 0 && (
        <EmptyState title={t.downloads.nothingTitle} message={t.downloads.nothingMessage} />
      )}
      {setlists.length > 0 && (
        <ul aria-label={t.downloads.publishedList} className="panel divided px-4">
          {setlists.map(({ setlistId, event, otherDates, revision }) => (
            <li key={setlistId} className="grid gap-2 py-4">
              <p>
                <Link href={`/events/${event.id}`} className="font-semibold">
                  {event.title}
                </Link>{' '}
                <span className="text-sm text-muted-foreground">
                  · {formatDate(event.startsAt, event.timezone, event.endDate)}
                  {otherDates > 0 && ` ${t.events.dates.more(otherDates)}`}
                </span>
              </p>
              <DownloadControl eventId={setlistId} publishedRevision={revision} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
