import {
  useApiMode,
  useDownloads,
  useFormatEventDate,
  useMessages,
  usePublishedSetlists,
} from '@missa/app-core';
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
  const demo = useApiMode() === 'demo';
  const downloads = useDownloads();
  const formatDate = useFormatEventDate();
  const { setlists, events, isPending } = usePublishedSetlists(ministry.ministry.id);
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
      {isPending && !events.isError && <LoadingState />}
      {!isPending && events.isSuccess && setlists.length === 0 && (
        <EmptyState title={t.downloads.nothingTitle} message={t.downloads.nothingMessage} />
      )}
      {setlists.map(({ setlistId, event, otherDates, revision }) => (
        <Panel key={setlistId}>
          <Strong>{event.title}</Strong>
          <Muted>
            {formatDate(event.startsAt, event.timezone, event.endDate)}
            {otherDates > 0 && ` ${t.events.dates.more(otherDates)}`}
          </Muted>
          <DownloadControl eventId={setlistId} publishedRevision={revision} />
        </Panel>
      ))}
    </Screen>
  );
}
