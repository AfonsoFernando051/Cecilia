import { TextInput, View, type TextInputProps } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { Muted, Strong } from './text';

interface TextFieldProps extends TextInputProps {
  readonly label: string;
  readonly error?: string | null | undefined;
  readonly hint?: string;
}

export function TextField({ label, error, hint, style, multiline, ...props }: TextFieldProps) {
  const { colors, spacing, radius, touchTarget, fontSize } = useTheme();
  return (
    <View style={{ gap: spacing[1] }}>
      <Strong importantForAccessibility="no">{label}</Strong>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={error ?? hint}
        placeholderTextColor={colors.mutedForeground}
        multiline={multiline}
        style={[
          {
            minHeight: multiline ? touchTarget * 4 : touchTarget + spacing[1],
            borderWidth: 1,
            borderColor: error ? colors.destructive : colors.input,
            borderRadius: radius.lg,
            paddingHorizontal: spacing[3],
            paddingVertical: spacing[2],
            backgroundColor: colors.card,
            color: colors.foreground,
            fontFamily: multiline ? fonts.mono : fonts.regular,
            // 16 px evita o zoom automático do iOS ao focar o campo.
            fontSize: fontSize.md,
            textAlignVertical: multiline ? 'top' : 'center',
          },
          style,
        ]}
        {...props}
      />
      {hint && <Muted>{hint}</Muted>}
      {error && (
        <Muted accessibilityLiveRegion="polite" style={{ color: colors.destructive }}>
          {error}
        </Muted>
      )}
    </View>
  );
}
