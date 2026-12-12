'use client';

import { momentTitle, resolveDisplayKey } from '@missa/domain';
import {
  AArrowDown,
  AArrowUp,
  AudioLines,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Maximize,
  Minimize,
  Moon,
  Sun,
  X,
} from 'lucide-react';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { KeyStepper } from '../../components/key-stepper';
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
import { useFullscreen } from './use-fullscreen';
import { useItemNavigation } from './use-item-navigation';
import { useWakeLock } from '../wake-lock/use-wake-lock';
import { ListenLinks } from '../../components/listen-links';
import { tunerPath } from '../tuner/back-path';
import { tunerEnabled } from '../tuner/tuner-enabled';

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
  const fullscreen = useFullscreen();
  const [focused, setFocused] = useState(false);
  const item = manifest.items[navigation.index];
  if (!item) return null;

  const display = resolveDisplayKey({
    eventKey: item.eventKey,
    personalKey: preferences.personalKeys[item.itemKey] ?? null,
  });
  const otherTheme = preferences.stageTheme === 'dark' ? 'light' : 'dark';
  const ThemeIcon = otherTheme === 'light' ? Sun : Moon;
  // O afinador volta para a mesma música, online ou pelas cópias do aparelho.
  const position = navigation.index + 1;
  const here = fromOfflineCopies
    ? `/offline?event=${encodeURIComponent(eventId)}&item=${position}`
    : `/play/${eventId}?item=${position}`;

  return (
    <div
      data-testid="stage"
      data-canvas={preferences.stageTheme}
      className={`${preferences.stageTheme} flex min-h-dvh flex-col bg-background text-foreground`}
    >
      <header className="sticky top-0 z-10 border-b bg-background px-4 py-2">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          {fromOfflineCopies ? (
            <a
              href="/offline"
              className={buttonVariants({ variant: 'ghost', size: 'icon' })}
              aria-label={t.musician.exit}
            >
              <X aria-hidden strokeWidth={1.75} />
            </a>
          ) : (
            <ButtonLink
              href={`/events/${eventId}`}
              variant="ghost"
              size="icon"
              aria-label={t.musician.exit}
            >
              <X aria-hidden strokeWidth={1.75} />
            </ButtonLink>
          )}
          {/* Posição e momento litúrgico ficam sempre visíveis (design). */}
          <div className="min-w-0 text-center" aria-live="polite">
            <p className="font-mono text-base font-bold">
              {t.musician.position(position, manifest.items.length)}
            </p>
            {momentTitle(item, t.moments) && (
              <p className="rubric">{momentTitle(item, t.moments)}</p>
            )}
          </div>
          {focused ? (
            <Button variant="outline" size="sm" onClick={() => setFocused(false)}>
              {t.musician.showControls}
            </Button>
          ) : (
            <div className="flex items-center">
              {/* Documento inteiro: sem rede, o service worker entrega o afinador guardado. */}
              {tunerEnabled() && (
                <a
                  href={tunerPath(here)}
                  className={buttonVariants({ variant: 'ghost', size: 'icon' })}
                  aria-label={t.tuner.open}
                >
                  <AudioLines aria-hidden strokeWidth={1.75} />
                </a>
              )}
              <Button
                variant="ghost"
                size="icon"
                aria-label={otherTheme === 'light' ? t.musician.lightTheme : t.musician.darkTheme}
                onClick={() => preferences.setStageTheme(otherTheme)}
              >
                <ThemeIcon aria-hidden strokeWidth={1.75} />
              </Button>
              {fullscreen.supported && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={fullscreen.active ? t.musician.exitFullScreen : t.musician.fullScreen}
                  onClick={fullscreen.toggle}
                >
                  {fullscreen.active ? (
                    <Minimize aria-hidden strokeWidth={1.75} />
                  ) : (
                    <Maximize aria-hidden strokeWidth={1.75} />
                  )}
                </Button>
              )}
            </div>
          )}
        </div>
      </header>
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
          fontSize={preferences.fontSize}
        />
      </main>
      {!focused && (
        <footer className="sticky bottom-0 border-t bg-background px-4 py-3">
          <div className="mx-auto grid max-w-4xl gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <KeyStepper
                label={t.musician.key}
                value={display.key}
                originalKey={item.eventKey}
                onChange={(key) =>
                  preferences.setPersonalKey(item.itemKey, key === item.eventKey ? null : key)
                }
              />
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t.musician.smallerFont}
                  onClick={() => preferences.changeFontSize(-1)}
                >
                  <AArrowDown aria-hidden strokeWidth={1.75} />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  aria-label={t.musician.largerFont}
                  onClick={() => preferences.changeFontSize(1)}
                >
                  <AArrowUp aria-hidden strokeWidth={1.75} />
                </Button>
              </div>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={preferences.showChords}
                  onChange={(e) => preferences.setShowChords(e.currentTarget.checked)}
                />
                {t.musician.showChords}
              </label>
              <label className="flex min-h-11 items-center gap-2">
                <input
                  type="checkbox"
                  checked={rehearsing}
                  onChange={(e) => onRehearsingChange(e.currentTarget.checked)}
                />
                {t.musician.rehearsalMode}{' '}
              </label>
              <Button variant="ghost" size="sm" onClick={() => setFocused(true)}>
                {t.musician.focusMode}
              </Button>
            </div>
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
          </div>
        </footer>
      )}
    </div>
  );
}
