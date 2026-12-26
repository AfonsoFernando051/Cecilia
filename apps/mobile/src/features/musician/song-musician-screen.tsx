import { shapeKey } from '@missa/chords';
import { CapoControl } from '../../ui/capo-control';
import {
  shownSheet,
  useSongArrangement,
  useMessages,
  usePreferences,
  useSong,
} from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import { resolveDisplayKey } from '@missa/domain';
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
import { ListenLinks } from '../../ui/listen-links';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { Muted, Title } from '../../ui/text';
import { GiveKey } from './give-key';
import { KeyForMyVoice } from './key-for-my-voice';
import { FocusControls, ReadingSettings, StageBottomBar, StageTopBar } from './stage-controls';
import { useSheetAutoScroll } from './use-sheet-auto-scroll';

/**
 * Modo músico de uma música avulsa da Biblioteca (BR28, RF32): a versão publicada, sem evento
 * nem repertório. Não há cópia no aparelho; a leitura exige conexão.
 */
export function SongMusicianScreen({
  songId,
  sheet,
}: {
  songId: string;
  /** Qual cifra abrir (BR58); sem ela, a completa. */
  sheet?: string | undefined;
}) {
  const t = useMessages();
  const router = useRouter();
  const song = useSong(songId);
  const preferences = usePreferences();
  const [rehearsing, setRehearsing] = useState(false);
  useKeepAwake();
  const leave = () =>
    router.canGoBack() ? router.back() : router.replace(`/songs/${encodeURIComponent(songId)}`);

  if (song.data?.song.status === 'published') {
    return (
      <ThemeScope name={preferences.stageTheme}>
        <Stage
          songId={songId}
          detail={song.data}
          sheet={sheet}
          onExit={leave}
          rehearsing={rehearsing}
          onRehearsingChange={setRehearsing}
        />
      </ThemeScope>
    );
  }
  return (
    <Screen title={t.musician.title}>
      {song.isError ? (
        <ErrorState error={song.error} onRetry={() => void song.refetch()} />
      ) : song.data ? (
        <EmptyState
          title={t.musician.songNotAvailableTitle}
          message={t.musician.songNotAvailableMessage}
        />
      ) : (
        <LoadingState label={t.musician.openingSong} />
      )}
      <Button label={t.musician.backToSong} variant="outline" onPress={leave} />
    </Screen>
  );
}

function Stage({
  songId,
  detail,
  sheet,
  onExit,
  rehearsing,
  onRehearsingChange,
}: {
  songId: string;
  detail: SongDetail;
  sheet: string | undefined;
  onExit: () => void;
  rehearsing: boolean;
  onRehearsingChange: (rehearsing: boolean) => void;
}) {
  const t = useMessages();
  const router = useRouter();
  const { colors, spacing, name } = useTheme();
  const preferences = usePreferences();
  const [focused, setFocused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { autoScroll, sheetProps } = useSheetAutoScroll(songId);
  const { song } = detail;
  const { view, version, lyricsOnly } = shownSheet(detail, sheet);
  const personalKeyId = `song:${songId}`;
  const { capo, setCapo } = useSongArrangement(songId, version.originalKey);
  const display = resolveDisplayKey({
    eventKey: version.originalKey,
    personalKey: preferences.personalKeys[personalKeyId] ?? null,
  });
  const personal = display.source === 'personal' && (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] }}>
      <Badge label={t.musician.songOriginalKey(version.originalKey)} tone="warning" />
      <Button
        label={t.musician.backToOriginalKey}
        variant="ghost"
        onPress={() => preferences.setPersonalKey(personalKeyId, null)}
      />
    </View>
  );

  return (
    <SafeAreaView testID="stage" style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar hidden={focused} barStyle={name === 'dark' ? 'light-content' : 'dark-content'} />
      {!focused && (
        <StageTopBar
          onExit={onExit}
          onOpenTuner={() => router.push('/tuner')}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}
      <ScrollView
        {...sheetProps}
        contentContainerStyle={{
          gap: spacing[3],
          padding: spacing[4],
          // No modo foco os controles flutuam sobre o fim da cifra.
          paddingBottom: focused ? spacing[16] + spacing[8] : spacing[10],
        }}
      >
        <Title>{song.title}</Title>
        {view !== 'complete' && <Badge label={t.sheets.views[view]} />}
        {!focused && (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              gap: spacing[3],
            }}
          >
            {!lyricsOnly && <CapoControl soundKey={display.key} value={capo} onChange={setCapo} />}
            <GiveKey soundKey={display.key} />
            <KeyForMyVoice
              versionId={version.id}
              originalKey={version.originalKey}
              currentKey={display.key}
              melody={version.melody}
              onUse={(key) =>
                preferences.setPersonalKey(personalKeyId, key === version.originalKey ? null : key)
              }
            />
          </View>
        )}
        {view === 'riff' && !focused && <Muted>{t.sheets.tabFixed(version.originalKey)}</Muted>}
        {rehearsing && <ListenLinks links={song.links} />}
        <ChordSheet
          source={version.chordPro}
          originalKey={version.originalKey}
          displayKey={shapeKey(display.key, capo)}
          showChords={preferences.showChords && !lyricsOnly}
          showDiagrams={preferences.showChordDiagrams && !lyricsOnly}
          showRiffs={preferences.showRiffs && !lyricsOnly}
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
          keyStepper={
            <KeyStepper
              label={t.musician.key}
              value={display.key}
              originalKey={version.originalKey}
              onChange={(key) =>
                preferences.setPersonalKey(personalKeyId, key === version.originalKey ? null : key)
              }
            />
          }
        />
      )}
      {settingsOpen && (
        <ReadingSettings
          onClose={() => setSettingsOpen(false)}
          autoScroll={autoScroll}
          lyricsOnly={lyricsOnly}
          rehearsing={rehearsing}
          onRehearsingChange={onRehearsingChange}
          onFocus={() => setFocused(true)}
        />
      )}
    </SafeAreaView>
  );
}
