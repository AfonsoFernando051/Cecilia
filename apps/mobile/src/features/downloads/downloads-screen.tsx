import {
  useApiMode,
  useDownloads,
  useFormatEventDate,
  useGuestSetlists,
  useMessages,
  usePublishedSetlists,
  type PublishedSetlist,
} from '@missa/app-core';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Heading, Muted, Strong } from '../../ui/text';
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
  const { setlists, events, isPending: ownPending } = usePublishedSetlists(ministry.ministry.id);
  const guest = useGuestSetlists();
  const isPending = ownPending || guest.isPending;
  const nothing = setlists.length === 0 && guest.setlists.length === 0;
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
      {!isPending && events.isSuccess && nothing && (
        <EmptyState title={t.downloads.nothingTitle} message={t.downloads.nothingMessage} />
      )}
      <SetlistPanels setlists={setlists} />
      {guest.setlists.length > 0 && <Heading>{t.eventInvite.asGuest}</Heading>}
      <SetlistPanels setlists={guest.setlists} />
    </Screen>
  );
}

function SetlistPanels({ setlists }: { setlists: readonly PublishedSetlist[] }) {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  return setlists.map(({ setlistId, event, otherDates, revision }) => (
    <Panel key={setlistId}>
      <Strong>{event.title}</Strong>
      <Muted>
        {formatDate(event.startsAt, event.timezone, event.endDate)}
        {otherDates > 0 && ` ${t.events.dates.more(otherDates)}`}
      </Muted>
      <DownloadControl eventId={setlistId} publishedRevision={revision} />
    </Panel>
  ));
}
