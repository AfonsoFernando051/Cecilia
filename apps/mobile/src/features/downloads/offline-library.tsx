import { formatInstant, useClock, useDownloads } from '@missa/app-core';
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
    <Screen title="Cópias neste aparelho">
      <Button label="Tentar reconectar" variant="outline" onPress={onRetry} />
      {!downloads.ready && <LoadingState label="Abrindo as cópias" />}
      {downloads.ready && copies.length === 0 && (
        <EmptyState
          title="Nenhuma cópia neste aparelho"
          message="Baixe um repertório com conexão para tocá-lo offline."
        />
      )}
      {downloads.ready &&
        copies.map(({ eventId, copy }) => {
          const valid = isValidAt(copy.validUntil, now);
          const expires = formatInstant(copy.validUntil, timezone);
          return (
            <Panel key={eventId}>
              <Strong>{copy.eventTitle}</Strong>
              <Muted>Revisão {copy.revision}</Muted>
              <Muted>{valid ? `Vale até ${expires}.` : `Cópia vencida em ${expires}.`}</Muted>
              {valid ? (
                <Button
                  label="Abrir modo músico"
                  accessibilityLabel={`Abrir modo músico: ${copy.eventTitle}`}
                  onPress={() => select(eventId)}
                />
              ) : (
                <Muted>Conecte-se para renovar o download.</Muted>
              )}
            </Panel>
          );
        })}
    </Screen>
  );
}
