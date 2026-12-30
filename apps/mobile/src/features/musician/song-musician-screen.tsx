import {
  sheetView,
  useSongArrangement,
  useMessages,
  usePreferences,
  useSong,
  sheetKey,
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
import { PersonalNote } from './personal-note';
import { ReadingCapo } from './reading-capo';
import { FocusControls, ReadingSettings, StageBottomBar, StageTopBar } from './stage-controls';
import { useSheetAutoScroll } from './use-sheet-auto-scroll';

/**
 * Modo músico de uma música avulsa da Biblioteca (BR28, RF32): a versão publicada, sem evento
 * nem repertório. Não há cópia no aparelho; a leitura exige conexão.
 */
export function SongMusicianScreen({
  songId,
  view,
}: {
  songId: string;
  /** `lyrics` abre só a letra (BR58). */
  view?: string | undefined;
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
          lyricsOnly={sheetView(song.data, view) === 'lyrics'}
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
  lyricsOnly,
  onExit,
  rehearsing,
  onRehearsingChange,
}: {
  songId: string;
  detail: SongDetail;
  lyricsOnly: boolean;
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
  const { song, latest } = detail;
  const personalKeyId = `song:${songId}`;
  const { capo, setCapo } = useSongArrangement(songId, latest.originalKey);
  const display = resolveDisplayKey({
    eventKey: latest.originalKey,
    personalKey: preferences.personalKeys[personalKeyId] ?? null,
  });
  const personal = display.source === 'personal' && (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing[2] }}>
      <Badge label={t.musician.songOriginalKey(latest.originalKey)} tone="warning" />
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
        {song.versionOf && <Badge label={t.versions.badges[song.versionOf.kind]} />}
        {lyricsOnly && <Badge label={t.versions.lyrics} />}
        {!focused && (
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              alignItems: 'flex-end',
              gap: spacing[3],
            }}
          >
            {!lyricsOnly && <ReadingCapo soundKey={display.key} value={capo} onChange={setCapo} />}
            <GiveKey soundKey={display.key} />
            <KeyForMyVoice
              versionId={latest.id}
              originalKey={latest.originalKey}
              currentKey={display.key}
              melody={latest.melody}
              onUse={(key) =>
                preferences.setPersonalKey(personalKeyId, key === latest.originalKey ? null : key)
              }
            />
          </View>
        )}
        {song.versionOf?.kind === 'riff' && !focused && (
          <Muted>{t.versions.tabFixed(latest.originalKey)}</Muted>
        )}
        {rehearsing && <ListenLinks links={song.links} />}
        <PersonalNote songId={songId} readOnly={focused} />
        <ChordSheet
          source={latest.chordPro}
          originalKey={latest.originalKey}
          displayKey={sheetKey({ soundKey: display.key, capo, instrument: preferences.instrument })}
          instrument={preferences.instrument}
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
              originalKey={latest.originalKey}
              onChange={(key) =>
                preferences.setPersonalKey(personalKeyId, key === latest.originalKey ? null : key)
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
