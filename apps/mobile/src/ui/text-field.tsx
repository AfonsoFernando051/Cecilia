import type { ReactNode, Ref } from 'react';
import { TextInput, View, type TextInputInstance, type TextInputProps } from 'react-native';
import { fonts, useTheme } from '../theme/theme';
import { Muted, Strong } from './text';

interface TextFieldProps extends TextInputProps {
  readonly label: string;
  readonly error?: string | null | undefined;
  readonly hint?: string;
  /** Controle ao lado do campo. */
  readonly trailing?: ReactNode;
  /** Para levar o foco ao campo, como depois de um envio recusado. */
  readonly ref?: Ref<TextInputInstance>;
}

export function TextField(allProps: TextFieldProps) {
  const { label, error, hint, trailing, style, multiline, ref, ...props } = allProps;
  const { colors, spacing, radius, touchTarget, fontSize } = useTheme();
  const input = (
    <TextInput
      ref={ref}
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
  );
  return (
    <View style={{ gap: spacing[1] }}>
      <Strong importantForAccessibility="no">{label}</Strong>
      {trailing ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
          <View style={{ flex: 1 }}>{input}</View>
          {trailing}
        </View>
      ) : (
        input
      )}
      {hint && <Muted>{hint}</Muted>}
      {error && (
        <Muted accessibilityLiveRegion="polite" style={{ color: colors.destructive }}>
          {error}
        </Muted>
      )}
    </View>
  );
}
