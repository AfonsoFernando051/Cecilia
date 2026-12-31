import {
  formatInstant,
  type PlayableSetlist,
  type SetlistOpening,
  useApiMode,
  useDownloads,
  useFeatures,
  useMockSettings,
  openingItem,
  usePlayableSetlist,
  usePreferences,
  useSetlistNavigation,
  useSharedPlayableSetlist,
  useMessages,
  sheetKey,
} from '@missa/app-core';
import { momentTitle, resolveDisplayKey } from '@missa/domain';
import type { OfflineKind } from '@missa/sync';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StatusBar, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ThemeScope, useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { KeyStepper } from '../../ui/key-stepper';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Body, Muted, Title } from '../../ui/text';
import { ListenLinks } from '../../ui/listen-links';
import { TeamNoteList } from '../../ui/team-note-list';
import { GiveKey } from './give-key';
import { KeyForMyVoice } from './key-for-my-voice';
import { MomentPicker } from './moment-picker';
import { PersonalNote } from './personal-note';
import { ReadingCapo } from './reading-capo';
import {
  FocusControls,
  ReadingSettings,
  StageBottomBar,
  StagePosition,
  StageTopBar,
} from './stage-controls';
import { useSheetAutoScroll } from './use-sheet-auto-scroll';

type OpenTuner = (item: number, momentOnly: boolean) => void;

interface MusicianScreenProps {
  /** O ID do evento ou, com `kind` igual a `playlist`, o da playlist (BR35). */
  readonly eventId: string;
  readonly kind?: OfflineKind;
  readonly initialItem?: number;
  /** A música tocada no repertório do evento (RF46); vale mais que a posição. */
  readonly initialItemKey?: string;
  /** Começar só pelo momento da música que abre (BR82). */
  readonly momentOnly?: boolean;
  readonly onExit?: (() => void) | undefined;
  /**
   * Abre o afinador fora da pilha do roteador, com o item em tela (a partir de 1) e se só o momento
   * dele está tocando, para voltar ao mesmo ponto; sem isto, o afinador é empilhado sobre esta tela.
   */
  readonly onOpenTuner?: OpenTuner | undefined;
}

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

type ReadySetlist = Extract<PlayableSetlist, { status: 'ready' }>;

/**
 * De onde vem o que se toca: um evento ou uma playlist da conta, que podem ter cópia no
 * aparelho, ou um repertório compartilhado por link (BR40), sempre lido do servidor.
 */
type Place =
  | { readonly kind: OfflineKind; readonly id: string }
  | { readonly kind: 'shared'; readonly signedIn: boolean };

/** Execução sem navegação global, com tela acesa e controles grandes (design). */
export function MusicianScreen({
  eventId,
  kind = 'event',
  initialItem = 1,
  initialItemKey,
  momentOnly = false,
  onExit,
  onOpenTuner,
}: MusicianScreenProps) {
  const setlist = usePlayableSetlist(eventId, kind, initialItemKey);
  return (
    <MusicianStage
      setlist={setlist}
      place={{ kind, id: eventId }}
      initialItem={initialItem}
      initialItemKey={initialItemKey}
      momentOnly={momentOnly}
      onExit={onExit}
      onOpenTuner={onOpenTuner}
    />
  );
}

/** O repertório que um link abre, no modo músico, sobre a tela do link (BR40). */
export function SharedMusicianScreen({
  code,
  signedIn = true,
  onExit,
}: {
  code: string;
  signedIn?: boolean;
  onExit: () => void;
}) {
  const setlist = useSharedPlayableSetlist(code);
  return (
    <MusicianStage
      setlist={setlist}
      place={{ kind: 'shared', signedIn }}
      initialItem={1}
      onExit={onExit}
    />
  );
}

function MusicianStage({
  setlist,
  place,
  initialItem,
  initialItemKey,
  momentOnly = false,
  onExit,
  onOpenTuner,
}: {
  setlist: PlayableSetlist;
  place: Place;
  initialItem: number;
  initialItemKey?: string | undefined;
  momentOnly?: boolean;
  onExit?: (() => void) | undefined;
  onOpenTuner?: OpenTuner | undefined;
}) {
  const t = useMessages();
  const playlist = place.kind === 'playlist';
  const shared = place.kind === 'shared';
  const preferences = usePreferences();
  const downloadsConnected = useFeatures().downloads;
  // Pessoal e só desta sessão de leitura. Fica aqui para sobreviver a uma recarga da revisão.
  const [rehearsing, setRehearsing] = useState(false);
  useKeepAwake();

  if (setlist.status === 'ready' && setlist.revision.manifest.items.length > 0) {
    const opening = openingItem(setlist.revision.manifest.items, {
      itemKey: initialItemKey,
      position: initialItem,
    });
    return (
      <ThemeScope name={preferences.stageTheme}>
        <Stage
          place={place}
          opening={{ position: opening.position, momentOnly: momentOnly && !opening.missing }}
          chosenMissing={opening.missing}
          setlist={setlist}
          onExit={onExit}
          onOpenTuner={onOpenTuner}
          rehearsing={rehearsing}
          onRehearsingChange={setRehearsing}
        />
      </ThemeScope>
    );
  }
  return (
    <Screen title={t.musician.title} back={!onExit}>
      {onExit && (
        <Button
          label={shared ? t.sharedSetlist.back : t.musician.backToCopies}
          variant="outline"
          onPress={onExit}
        />
      )}
      {setlist.status === 'loading' && (
        <LoadingState label={playlist ? t.playlists.musician.opening : t.musician.opening} />
      )}
      {(setlist.status === 'not-published' || setlist.status === 'ready') &&
        shared &&
        (setlist.status === 'ready' ? (
          <EmptyState title={t.sharedSetlist.title} message={t.sharedSetlist.empty} />
        ) : (
          <EmptyState
            title={t.sharedSetlist.notFoundTitle}
            message={t.sharedSetlist.notFoundMessage}
          />
        ))}
      {(setlist.status === 'not-published' || setlist.status === 'ready') &&
        !shared &&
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
          action={<Button label={t.common.tryAgain} variant="outline" onPress={setlist.retry} />}
        />
      )}
      {setlist.status === 'error' && (
        <>
          <ErrorState error={setlist.error} onRetry={setlist.retry} />
          {downloadsConnected && !shared && (
            <Body>{playlist ? t.playlists.musician.downloadFirst : t.musician.downloadFirst}</Body>
          )}
        </>
      )}
    </Screen>
  );
}

/** Só a demonstração simula a falta de conexão. */
function SimulatedOffline() {
  const t = useMessages();
  const { offline } = useMockSettings();
  return offline ? <Badge label={t.musician.offline} tone="warning" /> : null;
}

function SourceStatus({ place, setlist }: { place: Place; setlist: ReadySetlist }) {
  const t = useMessages();
  const { spacing } = useTheme();
  const demo = useApiMode() === 'demo';
  const downloads = useDownloads();
  const { manifest } = setlist.revision;
  // Só o que pode ter cópia no aparelho a renova; o compartilhado é lido a cada abertura.
  const download =
    place.kind === 'shared' ? null : () => void downloads.download(place.id, place.kind);
  return (
    <View style={{ gap: spacing[2] }}>
      {place.kind === 'playlist' && <Badge label={t.playlists.musician.playlistTag} />}
      {place.kind === 'shared' && <Badge label={t.sharedSetlist.musicianTag} />}
      <Muted>
        {manifest.eventTitle} · {t.musician.revision(manifest.revision)}
      </Muted>
      {/* Ler do servidor é o normal e não tem selo; a cópia baixada, sim. */}
      {setlist.source === 'local' ? (
        <Badge label={t.musician.localCopy} tone="success" />
      ) : (
        demo && <Badge label={t.musician.readingSimulated} tone="neutral" />
      )}
      {demo && <SimulatedOffline />}
      {setlist.copyExpired && download && (
        <>
          <Badge label={t.musician.expiredCopy} tone="warning" />
          <Button label={t.downloads.renew} variant="outline" onPress={download} />
        </>
      )}
      {setlist.updateAvailable && download && (
        <Button label={t.musician.updateRevision} variant="outline" onPress={download} />
      )}
    </View>
  );
}

function Stage({
  place,
  opening,
  chosenMissing,
  setlist,
  onExit,
  onOpenTuner,
  rehearsing,
  onRehearsingChange,
}: {
  place: Place;
  opening: SetlistOpening;
  /** A música escolhida no evento não está nesta lista, e a primeira abriu no lugar. */
  chosenMissing: boolean;
  setlist: ReadySetlist;
  onExit?: (() => void) | undefined;
  onOpenTuner?: OpenTuner | undefined;
  rehearsing: boolean;
  onRehearsingChange: (rehearsing: boolean) => void;
}) {
  const t = useMessages();
  const router = useRouter();
  const { colors, spacing, name } = useTheme();
  const preferences = usePreferences();
  const { manifest, payloads } = setlist.revision;
  const navigation = useSetlistNavigation(manifest.items, opening);
  const [focused, setFocused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  // Outra música começa parada, do topo (BR38).
  const { autoScroll, sheetProps } = useSheetAutoScroll(
    manifest.items[navigation.index]?.itemKey ?? '',
  );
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
  const playlist = place.kind === 'playlist';
  const home =
    place.kind === 'shared' ? '/' : playlist ? `/playlists/${place.id}` : `/events/${place.id}`;
  const leave = onExit ?? (() => (router.canGoBack() ? router.back() : router.replace(home)));
  // No app, a rota do afinador pede sessão: sem conta, o botão levaria à entrada.
  const visiting = place.kind === 'shared' && !place.signedIn;
  const openTuner = onOpenTuner ?? (() => router.push('/tuner'));

  const position =
    navigation.moments.length > 1 && !focused ? (
      <MomentPicker navigation={navigation} songs={manifest.items} />
    ) : (
      <StagePosition
        position={t.musician.position(navigation.position, navigation.total)}
        moment={momentTitle(item, t.moments)}
      />
    );
  const { nextMoment } = navigation;
  const personal = display.source === 'personal' && (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] }}>
      <Badge
        label={
          playlist
            ? item.capo === undefined
              ? t.musician.songOriginalKey(item.eventKey)
              : t.capo.savedKey(item.eventKey)
            : t.musician.personalKey(item.eventKey)
        }
        tone="warning"
      />
      <Button
        label={
          playlist
            ? item.capo === undefined
              ? t.musician.backToOriginalKey
              : t.capo.reset
            : t.musician.backToEventKey
        }
        variant="ghost"
        onPress={() => preferences.setPersonalKey(preferenceKey, null)}
      />
    </View>
  );

  return (
    <SafeAreaView testID="stage" style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar hidden={focused} barStyle={name === 'dark' ? 'light-content' : 'dark-content'} />
      {focused ? (
        <View style={{ paddingHorizontal: spacing[4], paddingTop: spacing[2] }}>{position}</View>
      ) : (
        <StageTopBar
          onExit={leave}
          onOpenTuner={
            visiting ? undefined : () => openTuner(navigation.index + 1, navigation.momentOnly)
          }
          onOpenSettings={() => setSettingsOpen(true)}
        >
          {position}
        </StageTopBar>
      )}
      <ScrollView
        key={item.itemKey}
        {...sheetProps}
        contentContainerStyle={{
          gap: spacing[3],
          padding: spacing[4],
          // No modo foco os controles flutuam sobre o fim da cifra.
          paddingBottom: focused ? spacing[16] + spacing[8] : spacing[10],
        }}
      >
        <Title>{item.songTitle}</Title>
        {!focused && <SourceStatus place={place} setlist={setlist} />}
        {chosenMissing && navigation.index === 0 && (
          <Body accessibilityRole="alert">
            {setlist.source === 'local' ? t.musician.songNotInCopy : t.musician.songNotInSetlist}
          </Body>
        )}
        {!focused && (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              gap: spacing[3],
            }}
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
          </View>
        )}
        {rehearsing && <ListenLinks key={item.itemKey} links={item.links} />}
        <TeamNoteList notes={item.notes ?? []} ownFunctions={manifest.ownFunctions} />
        <PersonalNote
          key={`note:${item.itemKey}`}
          songId={item.songId}
          kept={item.personalNote}
          readOnly={focused}
        />
        <ChordSheet
          source={payloads[item.songVersionId] ?? ''}
          originalKey={item.originalKey}
          displayKey={sheetKey({ soundKey: display.key, capo, instrument: preferences.instrument })}
          instrument={preferences.instrument}
          showChords={preferences.showChords}
          showDiagrams={preferences.showChordDiagrams}
          showRiffs={preferences.showRiffs}
          fontSize={preferences.fontSize}
          chordPreview
        />
      </ScrollView>
      {focused ? (
        <FocusControls autoScroll={autoScroll} onShowControls={() => setFocused(false)} />
      ) : (
        <StageBottomBar
          notice={personal}
          autoScroll={autoScroll}
          navigation={navigation}
          nextMoment={nextMoment && (momentTitle(nextMoment, t.moments) ?? t.setlist.noMoment)}
          keyStepper={
            <KeyStepper
              label={t.musician.key}
              value={display.key}
              originalKey={item.eventKey}
              onChange={(key) =>
                preferences.setPersonalKey(preferenceKey, key === item.eventKey ? null : key)
              }
            />
          }
        />
      )}
      {settingsOpen && (
        <ReadingSettings
          onClose={() => setSettingsOpen(false)}
          autoScroll={autoScroll}
          rehearsing={rehearsing}
          onRehearsingChange={onRehearsingChange}
          onFocus={() => setFocused(true)}
        />
      )}
    </SafeAreaView>
  );
}
