'use client';

import { momentTitle, resolveDisplayKey } from '@missa/domain';
import type { OfflineKind } from '@missa/sync';
import { ChevronLeft, ChevronRight, CloudOff } from 'lucide-react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink, buttonVariants } from '../../components/ui/button';
import {
  type PlayableRevision,
  type PlayableSetlist,
  useDownloads,
  useMockSettings,
  usePlayableSetlist,
  usePreferences,
  useApiMode,
  useFeatures,
  formatInstant,
  useMessages,
} from '@missa/app-core';
import { useState } from 'react';
import { Stage, StageControls, StageExit, StageHeader } from './stage';
import { useItemNavigation } from './use-item-navigation';
import { usePageAutoScroll } from './use-page-auto-scroll';
import { useWakeLock } from '../wake-lock/use-wake-lock';
import { ListenLinks } from '../../components/listen-links';
import { playPath } from './play-path';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface MusicianScreenProps {
  /** O ID do repertório do evento ou, com `kind` igual a `playlist`, o da playlist (BR35). */
  readonly eventId: string;
  readonly kind?: OfflineKind;
  /** A data do evento para onde a saída volta, quando não é a primeira (BR39). */
  readonly openedFrom?: string;
  readonly initialItem?: number;
  readonly fromOfflineCopies?: boolean;
}

/** Execução sem navegação global, com controles grandes (DESIGN_SYSTEM). */
export function MusicianScreen({
  eventId,
  kind = 'event',
  openedFrom = eventId,
  initialItem = 1,
  fromOfflineCopies = false,
}: MusicianScreenProps) {
  const t = useMessages();
  const setlist = usePlayableSetlist(eventId, kind);
  const downloadsConnected = useFeatures().downloads;
  // Pessoal e só desta sessão de leitura. Fica aqui para sobreviver a uma recarga da revisão.
  const [rehearsing, setRehearsing] = useState(false);
  useWakeLock();
  const playlist = kind === 'playlist';
  const notFound = setlist.status === 'not-published';

  if (setlist.status === 'ready' && setlist.revision.manifest.items.length > 0) {
    return (
      <Player
        eventId={eventId}
        kind={kind}
        openedFrom={openedFrom}
        initialItem={initialItem}
        setlist={setlist}
        fromOfflineCopies={fromOfflineCopies}
        rehearsing={rehearsing}
        onRehearsingChange={setRehearsing}
      />
    );
  }
  return (
    <main id="content" className="frame grid gap-4 py-10">
      {setlist.status === 'loading' && (
        <LoadingState label={playlist ? t.playlists.musician.opening : t.musician.opening} />
      )}
      {(setlist.status === 'not-published' || setlist.status === 'ready') &&
        (playlist ? (
          <EmptyState
            title={
              setlist.status === 'ready'
                ? t.playlists.musician.emptyTitle
                : t.playlists.musician.notFoundTitle
            }
            message={
              setlist.status === 'ready'
                ? t.playlists.musician.emptyMessage
                : t.playlists.musician.notFoundMessage
            }
          />
        ) : (
          <EmptyState
            title={t.musician.nothingPublishedTitle}
            message={t.musician.nothingPublishedMessage}
          />
        ))}
      {setlist.status === 'expired' && (
        <EmptyState
          title={t.musician.expiredCopy}
          message={t.musician.expiredMessage(formatInstant(setlist.validUntil, LOCAL_TIMEZONE, t))}
          action={
            <Button variant="outline" size="sm" onClick={setlist.retry}>
              {t.common.tryAgain}
            </Button>
          }
        />
      )}
      {setlist.status === 'error' && (
        <>
          <ErrorState error={setlist.error} onRetry={setlist.retry} />
          {downloadsConnected && (
            <p>{playlist ? t.playlists.musician.downloadFirst : t.musician.downloadFirst}</p>
          )}
        </>
      )}
      {fromOfflineCopies ? (
        <a
          href="/offline"
          className={buttonVariants({ variant: 'outline', className: 'justify-self-start' })}
        >
          {t.musician.backToCopies}
        </a>
      ) : (
        <ButtonLink
          href={playlist && notFound ? '/playlists' : leaveHref(kind, openedFrom)}
          variant="outline"
          className="justify-self-start"
        >
          {playlist ? (notFound ? t.playlists.back : t.playlists.musician.back) : t.events.back}
        </ButtonLink>
      )}
    </main>
  );
}

/** Para onde a saída do modo músico leva: a tela do evento ou a da playlist. */
const leaveHref = (kind: OfflineKind, id: string) =>
  kind === 'playlist' ? `/playlists/${id}` : `/events/${id}`;

type ReadySetlist = Extract<PlayableSetlist, { status: 'ready' }>;

/** Só a demonstração simula a falta de conexão. */
function SimulatedOffline() {
  const t = useMessages();
  const { offline } = useMockSettings();
  if (!offline) return null;
  return (
    <span className="badge badge-warning">
      <CloudOff aria-hidden size={14} /> {t.musician.offline}
    </span>
  );
}

function StatusBar({
  eventId,
  kind,
  setlist,
}: {
  eventId: string;
  kind: OfflineKind;
  setlist: ReadySetlist;
}) {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const downloads = useDownloads();
  const { manifest }: PlayableRevision = setlist.revision;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      {kind === 'playlist' && <span className="badge">{t.playlists.musician.playlistTag}</span>}
      <span>{manifest.eventTitle}</span>
      <span>· {t.musician.revision(manifest.revision)}</span>
      <span className={setlist.source === 'local' ? 'badge badge-success' : 'badge'}>
        {setlist.source === 'local'
          ? t.musician.localCopy
          : demo
            ? t.musician.readingSimulated
            : t.musician.reading}
      </span>
      {demo && <SimulatedOffline />}
      {setlist.copyExpired && (
        <>
          <span className="badge badge-warning">{t.musician.expiredCopy}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void downloads.download(eventId, kind)}
          >
            {t.downloads.renew}{' '}
          </Button>
        </>
      )}
      {setlist.updateAvailable && (
        <Button variant="outline" size="sm" onClick={() => void downloads.download(eventId, kind)}>
          {t.musician.updateRevision}
        </Button>
      )}
    </div>
  );
}

function Player({
  eventId,
  kind,
  openedFrom,
  initialItem,
  setlist,
  fromOfflineCopies,
  rehearsing,
  onRehearsingChange,
}: {
  eventId: string;
  kind: OfflineKind;
  openedFrom: string;
  initialItem: number;
  setlist: ReadySetlist;
  fromOfflineCopies: boolean;
  rehearsing: boolean;
  onRehearsingChange: (rehearsing: boolean) => void;
}) {
  const t = useMessages();
  const { manifest, payloads } = setlist.revision;
  const navigation = useItemNavigation(manifest.items.length, initialItem);
  const preferences = usePreferences();
  const [focused, setFocused] = useState(false);
  // Outra música começa parada, no topo da leitura (BR38).
  const autoScroll = usePageAutoScroll(String(navigation.index));
  const item = manifest.items[navigation.index];
  if (!item) return null;

  const display = resolveDisplayKey({
    eventKey: item.eventKey,
    personalKey: preferences.personalKeys[item.itemKey] ?? null,
  });
  // O afinador volta para a mesma música, online ou pelas cópias do aparelho.
  const position = navigation.index + 1;
  const playlist = kind === 'playlist';
  const here = fromOfflineCopies
    ? `/offline?${kind}=${encodeURIComponent(eventId)}&item=${position}`
    : playlist
      ? `/play/playlist/${eventId}?item=${position}`
      : playPath(eventId, { openedFrom, item: position });

  return (
    <Stage>
      <StageHeader
        exit={
          fromOfflineCopies ? (
            <StageExit href="/offline" fullPageLoad />
          ) : (
            <StageExit href={leaveHref(kind, openedFrom)} />
          )
        }
        // Posição e momento litúrgico ficam sempre visíveis (design).
        summary={
          <div className="min-w-0 text-center" aria-live="polite">
            <p className="font-mono text-base font-bold">
              {t.musician.position(position, manifest.items.length)}
            </p>
            {momentTitle(item, t.moments) && (
              <p className="rubric">{momentTitle(item, t.moments)}</p>
            )}
          </div>
        }
        tunerBackTo={here}
        focused={focused}
        onShowControls={() => setFocused(false)}
      />
      <main
        id="content"
        className="mx-auto grid w-full max-w-4xl flex-1 content-start gap-4 px-4 py-5"
      >
        {!focused && <StatusBar eventId={eventId} kind={kind} setlist={setlist} />}
        <h1>{item.songTitle}</h1>
        {rehearsing && <ListenLinks key={item.itemKey} links={item.links} />}
        <TransposedChordSheet
          source={payloads[item.songVersionId] ?? ''}
          originalKey={item.originalKey}
          displayKey={display.key}
          showChords={preferences.showChords}
          showDiagrams={preferences.showChordDiagrams}
          showRiffs={preferences.showRiffs}
          fontSize={preferences.fontSize}
        />
      </main>
      {!focused && (
        <StageControls
          displayKey={display.key}
          referenceKey={item.eventKey}
          onKeyChange={(key) =>
            preferences.setPersonalKey(item.itemKey, key === item.eventKey ? null : key)
          }
          rehearsing={rehearsing}
          onRehearsingChange={onRehearsingChange}
          onFocus={() => setFocused(true)}
          autoScroll={autoScroll}
        >
          {display.source === 'personal' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-warning">
                {playlist
                  ? t.musician.songOriginalKey(item.eventKey)
                  : t.musician.personalKey(item.eventKey)}
              </span>
              <Button
                variant="link"
                size="sm"
                onClick={() => preferences.setPersonalKey(item.itemKey, null)}
              >
                {playlist ? t.musician.backToOriginalKey : t.musician.backToEventKey}
              </Button>
            </div>
          )}
          <nav
            aria-label={playlist ? t.playlists.musician.items : t.musician.items}
            className="grid grid-cols-2 gap-3"
          >
            <Button
              variant="outline"
              size="lg"
              disabled={navigation.isFirst}
              onClick={navigation.previous}
            >
              <ChevronLeft aria-hidden strokeWidth={1.75} />
              {t.musician.previous}{' '}
            </Button>
            <Button size="lg" disabled={navigation.isLast} onClick={navigation.next}>
              {t.musician.next} <ChevronRight aria-hidden strokeWidth={1.75} />
            </Button>
          </nav>
        </StageControls>
      )}
    </Stage>
  );
}
