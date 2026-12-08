import { ChevronRight } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { Muted, Strong } from './text';

/** Cartões e painéis do design: 16 px de raio, borda e sem sombra. */
export function Panel({ children }: { children: ReactNode }) {
  const { colors, spacing, radius } = useTheme();
  return (
    <View
      style={{
        gap: spacing[3],
        padding: spacing[4],
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.xxl,
        backgroundColor: colors.card,
      }}
    >
      {children}
    </View>
  );
}

interface ListRowProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly status?: string;
  /** Destaca a linha na cor da paleta; o texto diz o porquê ao leitor de tela. */
  readonly highlight?: string;
  readonly onPress: () => void;
}

/** Linha tocável que o leitor de tela anuncia como um único botão. */
export function ListRow({ title, subtitle, status, highlight, onPress }: ListRowProps) {
  const { colors, spacing, radius, touchTarget } = useTheme();
  // Sobre o tom da paleta, o texto secundário perderia contraste.
  const tint = highlight ? { color: colors.secondaryForeground } : undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, subtitle, status, highlight].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget + spacing[4],
        padding: spacing[3],
        borderWidth: highlight ? 2 : 1,
        borderColor: highlight ? colors.primary : colors.border,
        borderRadius: radius.xl,
        backgroundColor: highlight ? colors.secondary : pressed ? colors.accent : colors.card,
        opacity: highlight && pressed ? 0.85 : 1,
      })}
    >
      <View style={{ flex: 1, gap: spacing[1] }}>
        <Strong style={tint}>{title}</Strong>
        {subtitle && <Muted style={tint}>{subtitle}</Muted>}
        {status && <Muted style={{ color: colors.destructive }}>{status}</Muted>}
      </View>
      <ChevronRight
        size={20}
        strokeWidth={1.75}
        color={highlight ? colors.secondaryForeground : colors.mutedForeground}
      />
    </Pressable>
  );
}
