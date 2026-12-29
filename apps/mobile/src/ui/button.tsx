import type { ComponentType } from 'react';
import { Pressable, Text, View } from 'react-native';
import { fonts, useTheme } from '../theme/theme';

export type ButtonVariant = 'primary' | 'outline' | 'ghost' | 'destructive';

/** Um ícone Lucide ou o de uma marca, que tem cor própria. */
export type ButtonIcon = ComponentType<{
  readonly testID?: string;
  readonly size?: number;
  readonly strokeWidth?: number;
  readonly color?: string;
}>;

interface ButtonProps {
  readonly label: string;
  readonly onPress?: () => void;
  readonly variant?: ButtonVariant;
  readonly disabled?: boolean;
  readonly selected?: boolean;
  /** Abre e fecha uma região: o leitor de tela diz se está aberta. */
  readonly expanded?: boolean;
  /** Substitui o rótulo lido pelo leitor de tela. */
  readonly accessibilityLabel?: string;
  readonly icon?: ButtonIcon;
  /** Mostra só o ícone; o rótulo continua acessível. */
  readonly iconOnly?: boolean;
  readonly grow?: boolean;
}

export function Button(props: ButtonProps) {
  const { label, onPress, variant = 'primary', disabled, selected, icon: Icon } = props;
  const { colors, spacing, radius, touchTarget, fontSize } = useTheme();
  const surface: Record<ButtonVariant, { background: string; foreground: string; border: string }> =
    {
      primary: {
        background: colors.primary,
        foreground: colors.primaryForeground,
        border: colors.primary,
      },
      outline: { background: colors.card, foreground: colors.foreground, border: colors.input },
      ghost: { background: 'transparent', foreground: colors.primary, border: 'transparent' },
      destructive: {
        background: colors.destructive,
        foreground: colors.destructiveForeground,
        border: colors.destructive,
      },
    };
  const tone = disabled
    ? { background: colors.muted, foreground: colors.mutedForeground, border: colors.muted }
    : surface[variant];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled), selected, expanded: props.expanded }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: spacing[2],
        flexGrow: props.grow ? 1 : 0,
        minHeight: touchTarget,
        minWidth: touchTarget,
        paddingHorizontal: props.iconOnly ? 0 : spacing[4],
        paddingVertical: spacing[2],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: selected ? colors.primary : tone.border,
        backgroundColor: selected ? colors.secondary : tone.background,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      {Icon && (
        <Icon
          testID="button-icon"
          size={20}
          strokeWidth={1.75}
          color={selected ? colors.secondaryForeground : tone.foreground}
        />
      )}
      {props.iconOnly ? (
        <View />
      ) : (
        <Text
          style={{
            color: selected ? colors.secondaryForeground : tone.foreground,
            fontFamily: fonts.bold,
            fontSize: fontSize.sm,
          }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
