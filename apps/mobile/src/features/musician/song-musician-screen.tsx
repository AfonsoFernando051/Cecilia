import { useMessages, usePreferences, useSong } from '@missa/app-core';
import type { SongDetail } from '@missa/api-client';
import { resolveDisplayKey } from '@missa/domain';
import { useKeepAwake } from 'expo-keep-awake';
import { useRouter } from 'expo-router';
import { AudioLines, X } from 'lucide-react-native';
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
import { Title } from '../../ui/text';
import { FontSizeButtons, LabelledSwitch, StageThemeButton } from './stage-controls';

/**
 * Modo músico de uma música avulsa da Biblioteca (BR28, RF32): a versão publicada, sem evento
 * nem repertório. Não há cópia no aparelho; a leitura exige conexão.
 */
export function SongMusicianScreen({ songId }: { songId: string }) {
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
  onExit,
  rehearsing,
  onRehearsingChange,
}: {
  songId: string;
  detail: SongDetail;
  onExit: () => void;
  rehearsing: boolean;
  onRehearsingChange: (rehearsing: boolean) => void;
}) {
  const t = useMessages();
  const router = useRouter();
  const { colors, spacing, name } = useTheme();
  const preferences = usePreferences();
  const [focused, setFocused] = useState(false);
  const { song, latest } = detail;
  const personalKeyId = `song:${songId}`;
  const display = resolveDisplayKey({
    eventKey: latest.originalKey,
    personalKey: preferences.personalKeys[personalKeyId] ?? null,
  });
  const bar = { paddingHorizontal: spacing[4], paddingVertical: spacing[2] } as const;

  return (
    <SafeAreaView testID="stage" style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar hidden={focused} barStyle={name === 'dark' ? 'light-content' : 'dark-content'} />
      <View style={[bar, { flexDirection: 'row', alignItems: 'center', gap: spacing[2] }]}>
        <Button label={t.musician.exit} variant="ghost" icon={X} iconOnly onPress={onExit} />
        <View style={{ flex: 1 }} />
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
              onPress={() => router.push('/tuner')}
            />
            <StageThemeButton />
          </>
        )}
      </View>
      <ScrollView contentContainerStyle={{ gap: spacing[3], padding: spacing[4] }}>
        <Title>{song.title}</Title>
        {rehearsing && <ListenLinks links={song.links} />}
        <ChordSheet
          source={latest.chordPro}
          originalKey={latest.originalKey}
          displayKey={display.key}
          showChords={preferences.showChords}
          showDiagrams={preferences.showChordDiagrams}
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
              originalKey={latest.originalKey}
              onChange={(key) =>
                preferences.setPersonalKey(personalKeyId, key === latest.originalKey ? null : key)
              }
            />
            <FontSizeButtons />
            <Button label={t.musician.focusMode} variant="ghost" onPress={() => setFocused(true)} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing[4] }}>
            <LabelledSwitch
              label={t.musician.showChords}
              value={preferences.showChords}
              onChange={preferences.setShowChords}
            />
            <LabelledSwitch
              label={t.musician.showChordDiagrams}
              value={preferences.showChordDiagrams}
              onChange={preferences.setShowChordDiagrams}
            />
            <LabelledSwitch
              label={t.musician.rehearsalMode}
              value={rehearsing}
              onChange={onRehearsingChange}
            />
          </View>
          {display.source === 'personal' && (
            <View style={{ gap: spacing[1] }}>
              <Badge label={t.musician.songOriginalKey(latest.originalKey)} tone="warning" />
              <Button
                label={t.musician.backToOriginalKey}
                variant="ghost"
                onPress={() => preferences.setPersonalKey(personalKeyId, null)}
              />
            </View>
          )}
        </View>
      )}
    </SafeAreaView>
  );
}
