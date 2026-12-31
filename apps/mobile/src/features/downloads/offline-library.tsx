import { formatInstant, useClock, useDownloads, useMessages } from '@missa/app-core';
import { isValidAt, type OfflineKind } from '@missa/sync';
import { AudioLines, Metronome } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { onAndroidBack } from '../../navigation/android-back';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { Panel } from '../../ui/panel';
import { Screen } from '../../ui/screen';
import { EmptyState, LoadingState } from '../../ui/states';
import { Muted, Strong } from '../../ui/text';
import { MetronomeScreen } from '../metronome/metronome-screen';
import { MusicianScreen } from '../musician/musician-screen';
import { TunerScreen } from '../tuner/tuner-screen';

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;

/** A música aberta no modo músico, a partir do item 1. */
interface Playing {
  /** O ID do evento ou, com `kind` igual a `playlist`, o da playlist. */
  readonly eventId: string;
  readonly kind: OfflineKind;
  readonly item: number;
  /** Só o momento da música, e não o repertório inteiro (BR82). */
  readonly momentOnly: boolean;
}

/**
 * Sem rede, a pilha do roteador não existe (o app precisa do servidor para montá-la): esta tela
 * troca entre as cópias, o modo músico, o afinador e o metrônomo, e lembra a música para voltar a ela.
 */
type Showing =
  | { readonly kind: 'copies' }
  | { readonly kind: 'metronome' }
  | { readonly kind: 'playing'; readonly playing: Playing }
  | { readonly kind: 'tuner'; readonly returnTo: Playing | null };

/** O afinador aberto de uma música volta a ela; as outras telas, às cópias. */
const previousOf = (showing: Showing): Showing =>
  showing.kind === 'tuner' && showing.returnTo
    ? { kind: 'playing', playing: showing.returnTo }
    : { kind: 'copies' };

export function OfflineLibrary({ onRetry }: { onRetry: () => void }) {
  const t = useMessages();
  const downloads = useDownloads();
  const now = useClock()();
  const [showing, show] = useState<Showing>({ kind: 'copies' });
  const showCopies = () => show({ kind: 'copies' });
  // O voltar do Android faz o mesmo que o da tela; nas cópias, fica com o sistema.
  useEffect(
    () => (showing.kind === 'copies' ? undefined : onAndroidBack(() => show(previousOf(showing)))),
    [showing],
  );

  if (showing.kind === 'metronome') return <MetronomeScreen onBack={showCopies} />;
  if (showing.kind === 'tuner') return <TunerScreen onBack={() => show(previousOf(showing))} />;
  if (showing.kind === 'playing') {
    const { eventId, kind, item, momentOnly } = showing.playing;
    return (
      <MusicianScreen
        eventId={eventId}
        kind={kind}
        initialItem={item}
        momentOnly={momentOnly}
        onExit={showCopies}
        onOpenTuner={(current, onlyMoment) =>
          show({
            kind: 'tuner',
            returnTo: { eventId, kind, item: current, momentOnly: onlyMoment },
          })
        }
      />
    );
  }

  const copies = Object.entries(downloads.states).flatMap(([eventId, state]) =>
    state.status === 'not_downloaded' || state.current === null
      ? []
      : [{ eventId, copy: state.current }],
  );

  return (
    <Screen title={t.downloads.deviceCopies}>
      <Button label={t.downloads.reconnect} variant="outline" onPress={onRetry} />
      <Button
        label={t.tuner.open}
        variant="outline"
        icon={AudioLines}
        onPress={() => show({ kind: 'tuner', returnTo: null })}
      />
      <Button
        label={t.metronome.open}
        variant="outline"
        icon={Metronome}
        onPress={() => show({ kind: 'metronome' })}
      />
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
              {copy.kind === 'playlist' && <Badge label={t.playlists.musician.playlistTag} />}
              <Strong>{copy.eventTitle}</Strong>
              <Muted>{t.musician.revision(copy.revision)}</Muted>
              <Muted>
                {valid ? t.downloads.validUntil(expires) : t.downloads.expiredOn(expires)}
              </Muted>
              {valid ? (
                <Button
                  label={t.events.openMusician}
                  accessibilityLabel={t.downloads.openMusicianOf(copy.eventTitle)}
                  onPress={() =>
                    show({
                      kind: 'playing',
                      playing: { eventId, kind: copy.kind ?? 'event', item: 1, momentOnly: false },
                    })
                  }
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
