'use client';

import { CloudOff } from 'lucide-react';
import { momentTitle, resolveDisplayKey } from '@missa/domain';
import type { OfflineKind } from '@missa/sync';
import { TransposedChordSheet } from '../../components/chord-sheet';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { Button, ButtonLink, buttonVariants } from '../../components/ui/button';
import {
  type PlayableRevision,
  type PlayableSetlist,
  type SetlistOpening,
  useDownloads,
  useMockSettings,
  openingItem,
  usePlayableSetlist,
  usePreferences,
  useSharedPlayableSetlist,
  useApiMode,
  useFeatures,
  formatInstant,
  useMessages,
  sheetKey,
} from '@missa/app-core';
import { useRef, useState } from 'react';
import {
  FocusControls,
  ReadingSettings,
  Stage,
  StageControls,
  StageExit,
  StageHeader,
  StageTitle,
} from './stage';
import { useItemNavigation } from './use-item-navigation';
import { usePageAutoScroll } from './use-page-auto-scroll';
import { useWakeLock } from '../wake-lock/use-wake-lock';
import { ListenLinks } from '../../components/listen-links';
import { ChordDiagramsRow } from './chord-diagrams-row';
import { GiveKey } from './give-key';
import { KeyForMyVoice } from './key-for-my-voice';
import { KeyPanel } from './key-panel';
import { MomentPicker } from './moment-picker';
import { PersonalNoteEditor } from './personal-note';
import { ReadingCapo } from './reading-capo';
import { SongNotes } from './song-notes';
import { MOMENT_SCOPE, playPath } from './play-path';

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

interface MusicianScreenProps {
  /** O ID do repertório do evento ou, com `kind` igual a `playlist`, o da playlist (BR35). */
  readonly eventId: string;
  readonly kind?: OfflineKind;
  /** A data do evento para onde a saída volta, quando não é a primeira (BR39). */
  readonly openedFrom?: string;
  readonly initialItem?: number;
  /** A música tocada no repertório do evento (RF46); vale mais que a posição. */
  readonly initialItemKey?: string;
  /** Começar só pelo momento da música que abre (BR82). */
  readonly momentOnly?: boolean;
  readonly fromOfflineCopies?: boolean;
}

/**
 * De onde vem o que se toca: um evento ou uma playlist da conta, que podem ter cópia no
 * aparelho, ou um repertório compartilhado por link (BR40), sempre lido do servidor.
 */
type Place =
  | {
      readonly kind: OfflineKind;
      readonly id: string;
      /** A data do evento para onde a saída volta, quando não é a primeira (BR39). */
      readonly openedFrom: string;
      readonly fromOfflineCopies: boolean;
    }
  | { readonly kind: 'shared'; readonly code: string; readonly onExit: () => void };

/** Execução sem navegação global, com controles grandes (DESIGN_SYSTEM). */
export function MusicianScreen({
  eventId,
  kind = 'event',
  openedFrom = eventId,
  initialItem = 1,
  initialItemKey,
  momentOnly = false,
  fromOfflineCopies = false,
}: MusicianScreenProps) {
  const setlist = usePlayableSetlist(eventId, kind, initialItemKey);
  return (
    <MusicianStage
      setlist={setlist}
      place={{ kind, id: eventId, openedFrom, fromOfflineCopies }}
      initialItem={initialItem}
      initialItemKey={initialItemKey}
      momentOnly={momentOnly}
    />
  );
}

/**
 * O repertório que um link abre, no modo músico (BR40). Abre na própria página do link, sem
 * navegar: o código fica no fragmento do endereço, que a navegação interna não preserva.
 */
export function SharedMusicianScreen({
  code,
  initialItem = 1,
  momentOnly = false,
  onExit,
}: {
  code: string;
  initialItem?: number;
  momentOnly?: boolean;
  onExit: () => void;
}) {
  const setlist = useSharedPlayableSetlist(code);
  return (
    <MusicianStage
      setlist={setlist}
      place={{ kind: 'shared', code, onExit }}
      initialItem={initialItem}
      momentOnly={momentOnly}
    />
  );
}

function MusicianStage({
  setlist,
  place,
  initialItem,
  initialItemKey,
  momentOnly,
}: {
  setlist: PlayableSetlist;
  place: Place;
  initialItem: number;
  momentOnly: boolean;
  initialItemKey?: string | undefined;
}) {
  const t = useMessages();
  const downloadsConnected = useFeatures().downloads;
  // Pessoal e só desta sessão de leitura. Fica aqui para sobreviver a uma recarga da revisão.
  const [rehearsing, setRehearsing] = useState(false);
  useWakeLock();
  const playlist = place.kind === 'playlist';
  const notFound = setlist.status === 'not-published';

  if (setlist.status === 'ready' && setlist.revision.manifest.items.length > 0) {
    const opening = openingItem(setlist.revision.manifest.items, {
      itemKey: initialItemKey,
      position: initialItem,
    });
    return (
      <Player
        place={place}
        opening={{ position: opening.position, momentOnly: momentOnly && !opening.missing }}
        chosenMissing={opening.missing}
        setlist={setlist}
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
        place.kind === 'shared' &&
        (setlist.status === 'ready' ? (
          <EmptyState title={t.sharedSetlist.title} message={t.sharedSetlist.empty} />
        ) : (
          <EmptyState
            title={t.sharedSetlist.notFoundTitle}
            message={t.sharedSetlist.notFoundMessage}
          />
        ))}
      {(setlist.status === 'not-published' || setlist.status === 'ready') &&
        place.kind !== 'shared' &&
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
          {downloadsConnected && place.kind !== 'shared' && (
            <p>{playlist ? t.playlists.musician.downloadFirst : t.musician.downloadFirst}</p>
          )}
        </>
      )}
      {place.kind === 'shared' ? (
        <Button variant="outline" className="justify-self-start" onClick={place.onExit}>
          {t.sharedSetlist.back}
        </Button>
      ) : place.fromOfflineCopies ? (
        <a
          href="/offline"
          className={buttonVariants({ variant: 'outline', className: 'justify-self-start' })}
        >
          {t.musician.backToCopies}
        </a>
      ) : (
        <ButtonLink
          href={playlist && notFound ? '/playlists' : leaveHref(place)}
          variant="outline"
          className="justify-self-start"
        >
          {playlist ? (notFound ? t.playlists.back : t.playlists.musician.back) : t.events.back}
        </ButtonLink>
      )}
    </main>
  );
}

/** Para onde a saída do modo músico leva: a tela da data do evento ou a da playlist. */
const leaveHref = (place: Exclude<Place, { kind: 'shared' }>) =>
  place.kind === 'playlist' ? `/playlists/${place.id}` : `/events/${place.openedFrom}`;

/**
 * O endereço desta música, para o afinador voltar a ela. O do repertório compartilhado é a
 * própria página do link, que reabre o modo músico na música do fragmento.
 */
function hereHref(place: Place, position: number, momentOnly: boolean): string {
  const scope = momentOnly ? `&scope=${MOMENT_SCOPE}` : '';
  if (place.kind === 'shared') {
    return `/shared-setlist#code=${place.code}&item=${position}${scope}`;
  }
  if (place.fromOfflineCopies) {
    return `/offline?${place.kind}=${encodeURIComponent(place.id)}&item=${position}${scope}`;
  }
  return place.kind === 'playlist'
    ? `/play/playlist/${place.id}?item=${position}`
    : playPath(place.id, { openedFrom: place.openedFrom, item: position, momentOnly });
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

/** O que pede atenção na cópia deste aparelho; sem nada a dizer, não toma espaço. */
function CopyStatus({ place, setlist }: { place: Place; setlist: ReadySetlist }) {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const downloads = useDownloads();
  // Só o que pode ter cópia no aparelho a renova; o compartilhado é lido a cada abertura.
  const download =
    place.kind === 'shared' ? null : () => void downloads.download(place.id, place.kind);
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm empty:hidden">
      {/* Ler do servidor é o normal e não tem selo; a cópia baixada, sim. */}
      {setlist.source === 'local' && (
        <span className="badge badge-success">{t.musician.localCopy}</span>
      )}
      {demo && <SimulatedOffline />}
      {setlist.copyExpired && download && (
        <>
          <span className="badge badge-warning">{t.musician.expiredCopy}</span>
          <Button variant="outline" size="sm" onClick={download}>
            {t.downloads.renew}{' '}
          </Button>
        </>
      )}
      {setlist.updateAvailable && download && (
        <Button variant="outline" size="sm" onClick={download}>
          {t.musician.updateRevision}
        </Button>
      )}
    </div>
  );
}

/** De onde vem a cifra, depois dela: quem toca já sabe onde está. */
function SheetOrigin({ place, setlist }: { place: Place; setlist: ReadySetlist }) {
  const t = useMessages();
  const demo = useApiMode() === 'demo';
  const { manifest }: PlayableRevision = setlist.revision;
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
      {place.kind === 'playlist' && (
        <span className="badge">{t.playlists.musician.playlistTag}</span>
      )}
      {place.kind === 'shared' && <span className="badge">{t.sharedSetlist.musicianTag}</span>}
      {/* Numa linha só: com o espaço da grade entre os dois, sobrava um vão antes do ponto. */}
      <span>
        <span>{manifest.eventTitle}</span> · <span>{t.musician.revision(manifest.revision)}</span>
      </span>
      {demo && setlist.source !== 'local' && (
        <span className="badge">{t.musician.readingSimulated}</span>
      )}
    </div>
  );
}

function Player({
  place,
  opening,
  chosenMissing,
  setlist,
  rehearsing,
  onRehearsingChange,
}: {
  place: Place;
  opening: SetlistOpening;
  /** A música escolhida no evento não está nesta lista, e a primeira abriu no lugar. */
  chosenMissing: boolean;
  setlist: ReadySetlist;
  rehearsing: boolean;
  onRehearsingChange: (rehearsing: boolean) => void;
}) {
  const t = useMessages();
  const { manifest, payloads } = setlist.revision;
  const navigation = useItemNavigation(manifest.items, opening);
  const preferences = usePreferences();
  const [focused, setFocused] = useState(false);
  // Outra música começa parada, no topo da leitura (BR38).
  const sheet = useRef<HTMLDivElement>(null);
  const autoScroll = usePageAutoScroll(String(navigation.index), sheet);
  const item = manifest.items[navigation.index];
  if (!item) return null;

  const preferenceKey =
    item.capo === undefined ? item.itemKey : `${item.itemKey}:${item.eventKey}:${item.capo}`;
  const display = resolveDisplayKey({
    eventKey: item.eventKey,
    personalKey: preferences.personalKeys[preferenceKey] ?? null,
  });
  // Cada músico põe o capotraste na sua leitura; sem escolha, vale o do repertório.
  const readingCapoId = `reading:${preferenceKey}`;
  const capo = preferences.capos[readingCapoId] ?? item.capo ?? 0;
  const setReadingCapo = (fret: number) => preferences.setCapo(readingCapoId, fret);
  // O afinador volta para a mesma música, online ou pelas cópias do aparelho.
  const backHere = hereHref(place, navigation.index + 1, navigation.momentOnly);
  const { nextMoment } = navigation;
  const playlist = place.kind === 'playlist';
  const fromOfflineCopies = place.kind !== 'shared' && place.fromOfflineCopies;

  return (
    <Stage>
      <StageHeader
        exit={
          place.kind === 'shared' ? (
            <StageExit onExit={place.onExit} />
          ) : fromOfflineCopies ? (
            <StageExit href="/offline" fullPageLoad />
          ) : (
            <StageExit href={leaveHref(place)} />
          )
        }
        // Posição e momento litúrgico ficam sempre visíveis (design).
        summary={
          navigation.moments.length > 1 && !focused ? (
            <MomentPicker navigation={navigation} songs={manifest.items} />
          ) : (
            <p className="truncate text-sm text-muted-foreground" aria-live="polite">
              <strong className="text-foreground">
                {t.musician.position(navigation.position, navigation.total)}
              </strong>
              {momentTitle(item, t.moments) && (
                <>
                  {' · '}
                  <span>{momentTitle(item, t.moments)}</span>
                </>
              )}
            </p>
          )
        }
        tunerBackTo={backHere}
        focused={focused}
        note={<PersonalNoteEditor key={`note:${item.itemKey}`} songId={item.songId} />}
        settings={
          <ReadingSettings
            rehearsing={rehearsing}
            onRehearsingChange={onRehearsingChange}
            autoScroll={autoScroll}
            onFocus={() => setFocused(true)}
          />
        }
      />
      <main
        id="content"
        className="mx-auto grid w-full max-w-4xl flex-1 content-start gap-2 px-4 py-3"
      >
        <StageTitle title={item.songTitle} capo={capo} />
        {!focused && <CopyStatus place={place} setlist={setlist} />}
        {chosenMissing && navigation.index === 0 && (
          <p role="status" className="notice notice-warning">
            {setlist.source === 'local' ? t.musician.songNotInCopy : t.musician.songNotInSetlist}
          </p>
        )}
        {rehearsing && <ListenLinks key={item.itemKey} links={item.links} />}
        <SongNotes
          key={`notes:${item.itemKey}`}
          notes={item.notes}
          ownFunctions={manifest.ownFunctions}
          songId={item.songId}
          kept={item.personalNote}
        />
        {!focused && <ChordDiagramsRow />}
        <TransposedChordSheet
          source={payloads[item.songVersionId] ?? ''}
          originalKey={item.originalKey}
          displayKey={sheetKey({ soundKey: display.key, capo, instrument: preferences.instrument })}
          instrument={preferences.instrument}
          showChords={preferences.showChords}
          showDiagrams={preferences.showChordDiagrams}
          showRiffs={preferences.showRiffs}
          fontSize={preferences.fontSize}
          chordPreview
          sheetRef={sheet}
        />
        {!focused && <SheetOrigin place={place} setlist={setlist} />}
      </main>
      {focused ? (
        <FocusControls autoScroll={autoScroll} onShowControls={() => setFocused(false)} />
      ) : (
        <StageControls
          keyPanel={
            <KeyPanel
              key={`key:${item.itemKey}`}
              displayKey={display.key}
              referenceKey={item.eventKey}
              onKeyChange={(key) =>
                preferences.setPersonalKey(preferenceKey, key === item.eventKey ? null : key)
              }
              notice={
                display.source === 'personal' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="badge badge-warning">
                      {playlist
                        ? item.capo === undefined
                          ? t.musician.songOriginalKey(item.eventKey)
                          : t.capo.savedKey(item.eventKey)
                        : t.musician.personalKey(item.eventKey)}
                    </span>
                    <Button
                      variant="link"
                      size="sm"
                      onClick={() => preferences.setPersonalKey(preferenceKey, null)}
                    >
                      {playlist
                        ? item.capo === undefined
                          ? t.musician.backToOriginalKey
                          : t.capo.reset
                        : t.musician.backToEventKey}
                    </Button>
                  </div>
                )
              }
            >
              <ReadingCapo soundKey={display.key} value={capo} onChange={setReadingCapo} />
              <GiveKey soundKey={display.key} />
              <KeyForMyVoice
                versionId={item.songVersionId}
                originalKey={item.originalKey}
                currentKey={display.key}
                melody={item.melody}
                onUse={(key) =>
                  preferences.setPersonalKey(preferenceKey, key === item.eventKey ? null : key)
                }
              />
            </KeyPanel>
          }
          onFocus={() => setFocused(true)}
          autoScroll={autoScroll}
          navigation={{
            label: playlist ? t.playlists.musician.items : t.musician.items,
            isFirst: navigation.isFirst,
            isLast: navigation.isLast,
            previous: navigation.previous,
            next: navigation.next,
            nextMoment: nextMoment && (momentTitle(nextMoment, t.moments) ?? t.setlist.noMoment),
          }}
        />
      )}
    </Stage>
  );
}
