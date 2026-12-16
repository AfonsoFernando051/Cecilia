import type { Ref } from 'react';
import { Text, type TextInstance, type TextProps } from 'react-native';
import { fonts, useTheme } from '../theme/theme';

export function Title({ style, ...props }: TextProps) {
  const { colors, fontSize } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[
        { color: colors.foreground, fontFamily: fonts.bold, fontSize: fontSize['2xl'] },
        style,
      ]}
      {...props}
    />
  );
}

/** `ref` leva o leitor de tela ao título do que acabou de abrir. */
export function Heading({ style, ...props }: TextProps & { ref?: Ref<TextInstance> }) {
  const { colors, fontSize } = useTheme();
  return (
    <Text
      accessibilityRole="header"
      style={[{ color: colors.foreground, fontFamily: fonts.bold, fontSize: fontSize.lg }, style]}
      {...props}
    />
  );
}

export function Body({ style, ...props }: TextProps) {
  const { colors, fontSize } = useTheme();
  return (
    <Text
      style={[
        { color: colors.foreground, fontFamily: fonts.regular, fontSize: fontSize.md },
        style,
      ]}
      {...props}
    />
  );
}

export function Strong({ style, ...props }: TextProps) {
  return <Body style={[{ fontFamily: fonts.bold }, style]} {...props} />;
}

export function Muted({ style, ...props }: TextProps) {
  const { colors, fontSize } = useTheme();
  return (
    <Body style={[{ color: colors.mutedForeground, fontSize: fontSize.sm }, style]} {...props} />
  );
}

/** Rótulo de momento litúrgico, como as rubricas de um missal. */
export function Rubric({ style, ...props }: TextProps) {
  const { colors } = useTheme();
  return (
    <Text
      style={[
        {
          color: colors.rubric,
          fontFamily: fonts.bold,
          fontSize: 11,
          letterSpacing: 0.9,
          textTransform: 'uppercase',
        },
        style,
      ]}
      {...props}
    />
  );
}
