import type { LucideIcon } from 'lucide-react-native';
import type { Ref } from 'react';
import { Pressable, View, type ViewInstance } from 'react-native';
import { useTheme } from '../theme/theme';
import { Body, Muted, Strong } from './text';

interface FieldButtonProps {
  readonly label: string;
  /** O grupo do campo, quando o rótulo se repete na tela; só o leitor de tela precisa dele. */
  readonly group?: string | undefined;
  readonly value: string;
  readonly icon: LucideIcon;
  readonly onPress: () => void;
  readonly error?: string | null | undefined;
  /** Para levar o leitor de tela ao campo, como depois de um envio recusado. */
  readonly ref?: Ref<ViewInstance>;
}

/** Campo que, em vez de teclado, abre uma escolha. */
export function FieldButton(props: FieldButtonProps) {
  const { label, group, value, icon: Icon, onPress, error, ref } = props;
  const { colors, spacing, radius, touchTarget } = useTheme();
  const name = group ? `${group}, ${label}` : label;
  return (
    <View style={{ gap: spacing[1] }}>
      <Strong importantForAccessibility="no">{label}</Strong>
      <Pressable
        ref={ref}
        accessibilityRole="button"
        accessibilityLabel={`${name}: ${value}`}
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
