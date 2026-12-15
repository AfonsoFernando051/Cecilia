import {
  formatInstant,
  type PlayableSetlist,
  useApiMode,
  useDownloads,
  useFeatures,
  useItemIndex,
  useMockSettings,
  usePlayableSetlist,
  usePreferences,
  useMessages,
} from '@missa/app-core';
import { momentTitle, resolveDisplayKey } from '@missa/domain';
import type { OfflineKind } from '@missa/sync';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { AudioLines, X } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, StatusBar, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts, ThemeScope, useTheme } from '../../theme/theme';
import { Badge } from '../../ui/badge';
import { Button } from '../../ui/button';
import { ChordSheet } from '../../ui/chord-sheet';
import { KeyStepper } from '../../ui/key-stepper';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Body, Muted, Rubric, Strong, Title } from '../../ui/text';
import { ListenLinks } from '../../ui/listen-links';
import {
  AutoScrollControls,
  FontSizeButtons,
  LabelledSwitch,
  ReadingSwitches,
  StageThemeButton,
} from './stage-controls';
import { useSheetAutoScroll } from './use-sheet-auto-scroll';

interface MusicianScreenProps {
  /** O ID do evento ou, com `kind` igual a `playlist`, o da playlist (BR35). */
  readonly eventId: string;
  readonly kind?: OfflineKind;
  readonly initialItem?: number;
  readonly onExit?: (() => void) | undefined;
  /**
   * Abre o afinador fora da pilha do roteador, com o item em tela (a partir de 1) para voltar a
   * ele; sem isto, o afinador é empilhado sobre esta tela.
   */
  readonly onOpenTuner?: ((item: number) => void) | undefined;
}

const LOCAL_TIMEZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;

type ReadySetlist = Extract<PlayableSetlist, { status: 'ready' }>;

/** Execução sem navegação global, com tela acesa e controles grandes (design). */
export function MusicianScreen({
  eventId,
  kind = 'event',
  initialItem = 1,
  onExit,
  onOpenTuner,
}: MusicianScreenProps) {
  const t = useMessages();
  const setlist = usePlayableSetlist(eventId, kind);
  const playlist = kind === 'playlist';
  const preferences = usePreferences();
  const downloadsConnected = useFeatures().downloads;
  // Pessoal e só desta sessão de leitura. Fica aqui para sobreviver a uma recarga da revisão.
  const [rehearsing, setRehearsing] = useState(false);
  useKeepAwake();

  if (setlist.status === 'ready' && setlist.revision.manifest.items.length > 0) {
    return (
      <ThemeScope name={preferences.stageTheme}>
        <Stage
          eventId={eventId}
          kind={kind}
          initialItem={initialItem}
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
      {onExit && <Button label={t.musician.backToCopies} variant="outline" onPress={onExit} />}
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
          action={<Button label={t.common.tryAgain} variant="outline" onPress={setlist.retry} />}
        />
      )}
      {setlist.status === 'error' && (
        <>
          <ErrorState error={setlist.error} onRetry={setlist.retry} />
          {downloadsConnected && (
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

function SourceStatus({
  eventId,
  kind,
  setlist,
}: {
  eventId: string;
  kind: OfflineKind;
  setlist: ReadySetlist;
}) {
  const t = useMessages();
  const { spacing } = useTheme();
  const demo = useApiMode() === 'demo';
  const downloads = useDownloads();
  const { manifest } = setlist.revision;
  return (
    <View style={{ gap: spacing[2] }}>
      {kind === 'playlist' && <Badge label={t.playlists.musician.playlistTag} />}
      <Muted>
        {manifest.eventTitle} · {t.musician.revision(manifest.revision)}
      </Muted>
      <Badge
        label={
          setlist.source === 'local'
            ? t.musician.localCopy
            : demo
              ? t.musician.readingSimulated
              : t.musician.reading
        }
        tone={setlist.source === 'local' ? 'success' : 'neutral'}
      />
      {demo && <SimulatedOffline />}
      {setlist.copyExpired && (
        <>
          <Badge label={t.musician.expiredCopy} tone="warning" />
          <Button
            label={t.downloads.renew}
            variant="outline"
            onPress={() => void downloads.download(eventId, kind)}
          />
        </>
      )}
      {setlist.updateAvailable && (
        <Button
          label={t.musician.updateRevision}
          variant="outline"
          onPress={() => void downloads.download(eventId, kind)}
        />
      )}
    </View>
  );
}

function Stage({
  eventId,
  kind,
  initialItem,
  setlist,
  onExit,
  onOpenTuner,
  rehearsing,
  onRehearsingChange,
}: {
  eventId: string;
  kind: OfflineKind;
  initialItem: number;
  setlist: ReadySetlist;
  onExit?: (() => void) | undefined;
  onOpenTuner?: ((item: number) => void) | undefined;
  rehearsing: boolean;
  onRehearsingChange: (rehearsing: boolean) => void;
}) {
  const t = useMessages();
  const router = useRouter();
  const { colors, spacing, name } = useTheme();
  const preferences = usePreferences();
  const { manifest, payloads } = setlist.revision;
  const navigation = useItemIndex(manifest.items.length, initialItem);
  const [focused, setFocused] = useState(false);
  // Outra música começa parada, do topo (BR38).
  const { autoScroll, sheetProps } = useSheetAutoScroll(
    manifest.items[navigation.index]?.itemKey ?? '',
  );
  const item = manifest.items[navigation.index];
  if (!item) return null;

  const display = resolveDisplayKey({
    eventKey: item.eventKey,
    personalKey: preferences.personalKeys[item.itemKey] ?? null,
  });
  const playlist = kind === 'playlist';
  const home = playlist ? `/playlists/${eventId}` : `/events/${eventId}`;
  const leave = onExit ?? (() => (router.canGoBack() ? router.back() : router.replace(home)));
  const openTuner = onOpenTuner ?? (() => router.push('/tuner'));
  const bar = { paddingHorizontal: spacing[4], paddingVertical: spacing[2] } as const;

  return (
    <SafeAreaView testID="stage" style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar hidden={focused} barStyle={name === 'dark' ? 'light-content' : 'dark-content'} />
      <View style={[bar, { flexDirection: 'row', alignItems: 'center', gap: spacing[2] }]}>
        <Button label={t.musician.exit} variant="ghost" icon={X} iconOnly onPress={leave} />
        {/* Posição e momento litúrgico ficam sempre visíveis (design). */}
        <View style={{ flex: 1, alignItems: 'center' }} accessibilityLiveRegion="polite">
          <Strong style={{ fontFamily: fonts.monoBold }}>
            {t.musician.position(navigation.index + 1, manifest.items.length)}
          </Strong>
          {momentTitle(item, t.moments) && <Rubric>{momentTitle(item, t.moments)}</Rubric>}
        </View>
        {focused ? (
          <Button
            label={t.musician.showControls}
            variant="outline"
            onPress={() => setFocused(false)}
          />
        ) : (
          <>
            <Button
              label={t.tuner.open}
              variant="ghost"
              icon={AudioLines}
              iconOnly
              onPress={() => openTuner(navigation.index + 1)}
            />
            <StageThemeButton />
          </>
        )}
      </View>
      <ScrollView
        key={item.itemKey}
        {...sheetProps}
        contentContainerStyle={{ gap: spacing[3], padding: spacing[4] }}
      >
        {!focused && <SourceStatus eventId={eventId} kind={kind} setlist={setlist} />}
        <Title>{item.songTitle}</Title>
        {rehearsing && <ListenLinks key={item.itemKey} links={item.links} />}
        <ChordSheet
          source={payloads[item.songVersionId] ?? ''}
          originalKey={item.originalKey}
          displayKey={display.key}
          showChords={preferences.showChords}
          showDiagrams={preferences.showChordDiagrams}
          showRiffs={preferences.showRiffs}
          fontSize={preferences.fontSize}
        />
      </ScrollView>
      {!focused && (
        <View style={[bar, { gap: spacing[2], borderTopWidth: 1, borderTopColor: colors.border }]}>
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'center',
              gap: spacing[2],
            }}
          >
            <KeyStepper
              label={t.musician.key}
              value={display.key}
              originalKey={item.eventKey}
              onChange={(key) =>
                preferences.setPersonalKey(item.itemKey, key === item.eventKey ? null : key)
              }
            />
            <FontSizeButtons />
            <Button label={t.musician.focusMode} variant="ghost" onPress={() => setFocused(true)} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[4] }}>
            <ReadingSwitches />
            <AutoScrollControls autoScroll={autoScroll} />
            <LabelledSwitch
              label={t.musician.rehearsalMode}
              value={rehearsing}
              onChange={onRehearsingChange}
            />
          </View>
          {display.source === 'personal' && (
            <View style={{ gap: spacing[1] }}>
              <Badge
                label={
                  playlist
                    ? t.musician.songOriginalKey(item.eventKey)
                    : t.musician.personalKey(item.eventKey)
                }
                tone="warning"
              />
              <Button
                label={playlist ? t.musician.backToOriginalKey : t.musician.backToEventKey}
                variant="ghost"
                onPress={() => preferences.setPersonalKey(item.itemKey, null)}
              />
            </View>
          )}
          <View style={{ flexDirection: 'row', gap: spacing[3] }}>
            <Button
              label={t.musician.previous}
              variant="outline"
              grow
              disabled={navigation.isFirst}
              onPress={navigation.previous}
            />
            <Button
              label={t.musician.next}
              grow
              disabled={navigation.isLast}
              onPress={navigation.next}
            />
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}
