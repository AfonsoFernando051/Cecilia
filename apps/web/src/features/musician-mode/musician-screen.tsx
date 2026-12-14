'use client';

import { momentTitle, resolveDisplayKey } from '@missa/domain';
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
import { useWakeLock } from '../wake-lock/use-wake-lock';
import { ListenLinks } from '../../components/listen-links';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface MusicianScreenProps {
  readonly eventId: string;
  readonly initialItem?: number;
  readonly fromOfflineCopies?: boolean;
}

/** Execução sem navegação global, com controles grandes (DESIGN_SYSTEM). */
export function MusicianScreen({
  eventId,
  initialItem = 1,
  fromOfflineCopies = false,
}: MusicianScreenProps) {
  const t = useMessages();
  const setlist = usePlayableSetlist(eventId);
  const downloadsConnected = useFeatures().downloads;
  // Pessoal e só desta sessão de leitura. Fica aqui para sobreviver a uma recarga da revisão.
  const [rehearsing, setRehearsing] = useState(false);
  useWakeLock();

  if (setlist.status === 'ready' && setlist.revision.manifest.items.length > 0) {
    return (
      <Player
        eventId={eventId}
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
      {setlist.status === 'loading' && <LoadingState label={t.musician.opening} />}
      {(setlist.status === 'not-published' || setlist.status === 'ready') && (
        <EmptyState
          title={t.musician.nothingPublishedTitle}
          message={t.musician.nothingPublishedMessage}
        />
      )}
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
          {downloadsConnected && <p>{t.musician.downloadFirst}</p>}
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
        <ButtonLink href={`/events/${eventId}`} variant="outline" className="justify-self-start">
          {t.events.back}
        </ButtonLink>
      )}
    </main>
  );
}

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

function StatusBar({ eventId, setlist }: { eventId: string; setlist: ReadySetlist }) {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const downloads = useDownloads();
  const { manifest }: PlayableRevision = setlist.revision;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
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
          <Button variant="outline" size="sm" onClick={() => void downloads.download(eventId)}>
            {t.downloads.renew}{' '}
          </Button>
        </>
      )}
      {setlist.updateAvailable && (
        <Button variant="outline" size="sm" onClick={() => void downloads.download(eventId)}>
          {t.musician.updateRevision}
        </Button>
      )}
    </div>
  );
}

function Player({
  eventId,
  initialItem,
  setlist,
  fromOfflineCopies,
  rehearsing,
  onRehearsingChange,
}: {
  eventId: string;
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
  const item = manifest.items[navigation.index];
  if (!item) return null;

  const display = resolveDisplayKey({
    eventKey: item.eventKey,
    personalKey: preferences.personalKeys[item.itemKey] ?? null,
  });
  // O afinador volta para a mesma música, online ou pelas cópias do aparelho.
  const position = navigation.index + 1;
  const here = fromOfflineCopies
    ? `/offline?event=${encodeURIComponent(eventId)}&item=${position}`
    : `/play/${eventId}?item=${position}`;

  return (
    <Stage>
      <StageHeader
        exit={
          fromOfflineCopies ? (
            <StageExit href="/offline" fullPageLoad />
          ) : (
            <StageExit href={`/events/${eventId}`} />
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
        {!focused && <StatusBar eventId={eventId} setlist={setlist} />}
        <h1>{item.songTitle}</h1>
        {rehearsing && <ListenLinks key={item.itemKey} links={item.links} />}
        <TransposedChordSheet
          source={payloads[item.songVersionId] ?? ''}
          originalKey={item.originalKey}
          displayKey={display.key}
          showChords={preferences.showChords}
          showDiagrams={preferences.showChordDiagrams}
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
        >
          {display.source === 'personal' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="badge badge-warning">{t.musician.personalKey(item.eventKey)}</span>
              <Button
                variant="link"
                size="sm"
                onClick={() => preferences.setPersonalKey(item.itemKey, null)}
              >
                {t.musician.backToEventKey}
              </Button>
            </div>
          )}
          <nav aria-label={t.musician.items} className="grid grid-cols-2 gap-3">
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
