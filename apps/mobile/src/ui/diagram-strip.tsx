import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { fonts, useTheme } from '../theme/theme';

interface DiagramStripProps {
  readonly label: string;
  readonly entries: readonly { readonly name: string; readonly figure: ReactNode }[];
}

/** Um desenho por acorde da música, numa faixa que rola na horizontal. */
export function DiagramStrip({ label, entries }: DiagramStripProps) {
  const { colors, spacing, fontSize } = useTheme();
  if (entries.length === 0) return null;
  return (
    <ScrollView
      horizontal
      // No Android a barra fica à vista: a faixa continua além da tela.
      persistentScrollbar
      accessibilityLabel={label}
      contentContainerStyle={{ gap: spacing[4] }}
    >
      {entries.map((entry) => (
        <View key={entry.name} style={{ alignItems: 'center', gap: spacing[1] }}>
          {/* O nome já está na descrição do desenho: o leitor de tela não o lê duas vezes. */}
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ color: colors.chord, fontFamily: fonts.monoBold, fontSize: fontSize.md }}
          >
            {entry.name}
          </Text>
          {entry.figure}
        </View>
      ))}
    </ScrollView>
  );
}
