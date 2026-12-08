import { formatInstant, useClock, useDownloads, useMessages } from '@missa/app-core';
import { isValidAt } from '@missa/sync';
import { useState } from 'react';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, LoadingState } from '../../ui/states';
import { Muted, Strong } from '../../ui/text';
import { MusicianScreen } from '../musician/musician-screen';

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

export function OfflineLibrary({ onRetry }: { onRetry: () => void }) {
  const t = useMessages();
  const downloads = useDownloads();
  const now = useClock()();
  const [selected, select] = useState<string | null>(null);

  if (selected) {
    return <MusicianScreen eventId={selected} onExit={() => select(null)} />;
  }

  const copies = Object.entries(downloads.states).flatMap(([eventId, state]) =>
    state.status === 'not_downloaded' || state.current === null
      ? []
      : [{ eventId, copy: state.current }],
  );

  return (
    <Screen title={t.downloads.deviceCopies}>
      <Button label={t.downloads.reconnect} variant="outline" onPress={onRetry} />
      {!downloads.ready && <LoadingState label={t.downloads.openingCopies} />}
      {downloads.ready && copies.length === 0 && (
        <EmptyState title={t.downloads.noCopiesTitle} message={t.downloads.noCopiesMessage} />
      )}
      {downloads.ready &&
        copies.map(({ eventId, copy }) => {
          const valid = isValidAt(copy.validUntil, now);
          const expires = formatInstant(copy.validUntil, timezone, t);
          return (
            <Panel key={eventId}>
              <Strong>{copy.eventTitle}</Strong>
              <Muted>{t.musician.revision(copy.revision)}</Muted>
              <Muted>
                {valid ? t.downloads.validUntil(expires) : t.downloads.expiredOn(expires)}
              </Muted>
              {valid ? (
                <Button
                  label={t.events.openMusician}
                  accessibilityLabel={t.downloads.openMusicianOf(copy.eventTitle)}
                  onPress={() => select(eventId)}
                />
              ) : (
                <Muted>{t.downloads.connectToRenewCopy}</Muted>
              )}
            </Panel>
          );
        })}
    </Screen>
  );
}
