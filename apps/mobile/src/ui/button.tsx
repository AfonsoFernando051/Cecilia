import type { NativeTheme } from '@missa/design-tokens';
import { Pressable, StyleSheet, Text } from 'react-native';

interface ButtonProps {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  selected?: boolean;
  theme: NativeTheme;
}

export function Button({ label, onPress, disabled, selected, theme }: ButtonProps) {
  const { colors, spacing, radius, touchTarget, fontSize } = theme;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: touchTarget,
          minWidth: touchTarget,
          paddingHorizontal: spacing[3],
          paddingVertical: spacing[2],
          borderRadius: radius.md,
          backgroundColor: disabled || selected === false ? colors.surfaceMuted : colors.primary,
          borderWidth: 1,
          borderColor: selected === false ? colors.borderStrong : 'transparent',
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <Text
        style={{
          color: disabled || selected === false ? colors.textMuted : colors.primaryForeground,
          fontSize: fontSize.sm,
          fontFamily: 'Inter Bold',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { justifyContent: 'center', alignItems: 'center' },
});
