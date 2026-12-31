import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { fonts, useTheme } from '../theme/theme';

interface DiagramStripProps {
  readonly label: string;
  readonly entries: readonly {
    readonly name: string;
    readonly figure: ReactNode;
    /** O que dá para fazer com o desenho: embaixo dele, e ao tocar em qualquer parte. */
    readonly action?: { readonly text: string; readonly label: string; onPress(): void } | null;
  }[];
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
        <Pressable
          key={entry.name}
          // O leitor de tela encontra o desenho e o botão em separado.
          accessible={false}
          disabled={!entry.action}
          onPress={entry.action?.onPress}
          style={{ alignItems: 'center', gap: spacing[1] }}
        >
          {/* O nome já está na descrição do desenho: o leitor de tela não o lê duas vezes. */}
          <Text
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ color: colors.chord, fontFamily: fonts.monoBold, fontSize: fontSize.md }}
          >
            {entry.name}
          </Text>
          {entry.figure}
          {entry.action && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={entry.action.label}
              onPress={entry.action.onPress}
            >
              <Text
                style={{
                  color: colors.mutedForeground,
                  fontFamily: fonts.regular,
                  fontSize: fontSize.xs,
                }}
              >
                {entry.action.text}
              </Text>
            </Pressable>
          )}
        </Pressable>
      ))}
    </ScrollView>
  );
}
