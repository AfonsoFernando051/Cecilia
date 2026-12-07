import type { LucideIcon } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { Body, Muted, Strong } from './text';

interface FieldButtonProps {
  readonly label: string;
  readonly value: string;
  readonly icon: LucideIcon;
  readonly onPress: () => void;
  readonly error?: string | null | undefined;
}

/** Campo que, em vez de teclado, abre uma escolha. */
export function FieldButton({ label, value, icon: Icon, onPress, error }: FieldButtonProps) {
  const { colors, spacing, radius, touchTarget } = useTheme();
  return (
    <View style={{ gap: spacing[1] }}>
      <Strong importantForAccessibility="no">{label}</Strong>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        accessibilityHint={error ?? undefined}
        onPress={onPress}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing[2],
          minHeight: touchTarget,
          paddingHorizontal: spacing[3],
          borderWidth: 1,
          borderColor: error ? colors.destructive : colors.input,
          borderRadius: radius.lg,
          backgroundColor: colors.card,
        }}
      >
        <Body>{value}</Body>
        <Icon size={20} strokeWidth={1.75} color={colors.mutedForeground} />
      </Pressable>
      {error && (
        <Muted accessibilityLiveRegion="polite" style={{ color: colors.destructive }}>
          {error}
        </Muted>
      )}
    </View>
  );
}
