import { queryKeys } from '@missa/api-client';
import {
  useFormatEventDate,
  useApi,
  useApiMode,
  useDownloads,
  useMinistryEvents,
  useMessages,
} from '@missa/app-core';
import { useQueries } from '@tanstack/react-query';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Muted, Strong } from '../../ui/text';
import { MinistryScope, type MinistryScopeValue } from '../ministry/ministry-scope';
import { DownloadControl } from './download-control';

export function DownloadsScreen() {
  const t = useMessages();
  return (
    <MinistryScope title={t.navigation.downloads} back>
      {(scope) => <DownloadsContent {...scope} />}
    </MinistryScope>
  );
}

function DownloadsContent({ ministry }: MinistryScopeValue) {
  const t = useMessages();
  const api = useApi();
  const demo = useApiMode() === 'demo';
  const downloads = useDownloads();
  const formatDate = useFormatEventDate();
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
    <Screen title={t.navigation.downloads} eyebrow={ministry.ministry.name} back>
      {demo && <Badge label={t.common.simulated} tone="mock" />}
      <Muted>{demo ? t.downloads.demoCopiesInApp : t.downloads.keptInApp}</Muted>
      {hasCopies && (
        <Button
          label={t.downloads.removeAll}
          variant="outline"
          onPress={() => void downloads.clearAll()}
        />
      )}
      {events.isError && <ErrorState error={events.error} onRetry={() => void events.refetch()} />}
      {loading && !events.isError && <LoadingState />}
      {!loading && events.isSuccess && published.length === 0 && (
        <EmptyState title={t.downloads.nothingTitle} message={t.downloads.nothingMessage} />
      )}
      {published.map(({ event, revision }) => (
        <Panel key={event.id}>
          <Strong>{event.title}</Strong>
          <Muted>{formatDate(event.startsAt, event.timezone, event.endDate)}</Muted>
          <DownloadControl eventId={event.id} publishedRevision={revision} />
        </Panel>
      ))}
    </Screen>
  );
}
