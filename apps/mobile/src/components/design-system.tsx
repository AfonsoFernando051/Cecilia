import { parseChordPro, transposeSong } from '@missa/chords';
import type { MusicalKey } from '@missa/chords';
import { nativeTheme } from '@missa/design-tokens';
import type { ThemeName } from '@missa/design-tokens';
import { useState } from 'react';
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '../ui/button';
import { ChordSheet } from './chord-sheet';

const example = parseChordPro(
  '{title: Caminho da manhã}\n[C/G]A manhã abre caminho\n[Am]Seguimos juntos [F]pela estrada',
);
const originalKey = { tonic: 0, mode: 'major' } as const;
const keys = [
  { label: 'Dó (C)', key: originalKey },
  { label: 'Ré (D)', key: { tonic: 2, mode: 'major' } },
] as const;

export function DesignSystem() {
  const systemTheme = useColorScheme();
  const [preferredTheme, setPreferredTheme] = useState<ThemeName | null>(null);
  const [key, setKey] = useState<MusicalKey>(originalKey);
  const theme = nativeTheme(preferredTheme ?? systemTheme ?? 'light');
  const { colors, spacing, radius, fontSize, fontFamily, touchTarget } = theme;
  const headingStyle = {
    color: colors.foreground,
    fontFamily: 'Inter Bold',
    fontSize: fontSize['2xl'],
  } as const;
  const bodyStyle = {
    color: colors.foreground,
    fontFamily: fontFamily.sans,
    fontSize: fontSize.md,
  };
  const panelStyle = {
    backgroundColor: colors.card,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.xxl,
    gap: spacing[4],
    padding: spacing[4],
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={theme.name === 'dark' ? 'light-content' : 'dark-content'} />
      <ScrollView contentContainerStyle={[styles.frame, { gap: spacing[4], padding: spacing[4] }]}>
        <Text
          style={[
            bodyStyle,
            {
              borderLeftWidth: spacing[1],
              borderLeftColor: colors.gold,
              paddingLeft: spacing[3],
              fontWeight: '700',
            },
          ]}
        >
          Missa Música
        </Text>
        <View style={{ gap: spacing[2] }}>
          <Text accessibilityRole="header" style={[headingStyle, { fontSize: fontSize['3xl'] }]}>
            Sistema de design
          </Text>
          <Text style={[bodyStyle, { color: colors.mutedForeground }]}>
            Prévia dos componentes do Missa Música com dados fictícios.
          </Text>
        </View>
        <View style={[styles.actions, { gap: spacing[2] }]}>
          <Button
            label="Tema claro"
            selected={theme.name === 'light'}
            onPress={() => setPreferredTheme('light')}
            theme={theme}
          />
          <Button
            label="Tema escuro"
            selected={theme.name === 'dark'}
            onPress={() => setPreferredTheme('dark')}
            theme={theme}
          />
        </View>
        <View style={panelStyle}>
          <Text accessibilityRole="header" style={headingStyle}>
            {example.metadata.title}
          </Text>
          <Text style={bodyStyle}>Tom da prévia</Text>
          <View style={[styles.actions, { gap: spacing[2] }]}>
            {keys.map((option) => (
              <Button
                key={option.label}
                label={option.label}
                selected={option.key.tonic === key.tonic}
                onPress={() => setKey(option.key)}
                theme={theme}
              />
            ))}
          </View>
          <ChordSheet song={transposeSong(example, { from: originalKey, to: key })} theme={theme} />
        </View>
        <View style={panelStyle}>
          <Text accessibilityRole="header" style={headingStyle}>
            Controles e estados
          </Text>
          <Text style={bodyStyle}>Nome do repertório</Text>
          <TextInput
            accessibilityLabel="Nome do repertório"
            placeholder="Ex.: Ensaio de sábado"
            placeholderTextColor={colors.mutedForeground}
            style={[
              bodyStyle,
              {
                minHeight: touchTarget,
                borderWidth: 1,
                borderColor: colors.input,
                borderRadius: radius.lg,
                paddingHorizontal: spacing[3],
              },
            ]}
          />
          <Button label="Publicar repertório" disabled theme={theme} />
          <View
            style={{
              borderLeftWidth: spacing[1],
              borderLeftColor: colors.gold,
              backgroundColor: colors.muted,
              padding: spacing[3],
            }}
          >
            <Text style={[bodyStyle, { fontWeight: '700' }]}>Sem conexão</Text>
            <Text style={[bodyStyle, { color: colors.mutedForeground }]}>
              Exemplo de aviso para o modo offline.
            </Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  frame: { width: '100%', maxWidth: 740, alignSelf: 'center' },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
});
