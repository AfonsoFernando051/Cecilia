import { Image, Pressable, Text } from 'react-native';
import googleLogo from '../../../assets/google-g.png';
import { fonts, useTheme } from '../../theme/theme';

/**
 * Tema claro do botão do Google: fundo, contorno e texto fixos, em qualquer tema do app. O
 * "G" colorido só pode aparecer sobre fundo branco, e o botão deve pesar tanto quanto os
 * demais meios de entrada. Valores das diretrizes de marca do Google (Sign in with Google).
 */
const GOOGLE_LIGHT = { fill: '#FFFFFF', stroke: '#747775', text: '#1F1F1F' } as const;
const LOGO = 20;

interface GoogleBrandButtonProps {
  /** "Continuar com Google": as diretrizes pedem "Sign in/Sign up/Continue with Google". */
  readonly label: string;
  readonly onPress: () => void;
  readonly disabled?: boolean;
}

export function GoogleBrandButton({ label, onPress, disabled }: GoogleBrandButtonProps) {
  const { radius, spacing, touchTarget, fontSize } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget,
        paddingHorizontal: spacing[4],
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: GOOGLE_LIGHT.stroke,
        backgroundColor: GOOGLE_LIGHT.fill,
        opacity: disabled ? 0.6 : pressed ? 0.85 : 1,
      })}
    >
      <Image
        testID="google-logo"
        // Decorativo: o rótulo do botão já diz a ação.
        accessible={false}
        source={googleLogo}
        style={{ width: LOGO, height: LOGO }}
      />
      <Text style={{ color: GOOGLE_LIGHT.text, fontFamily: fonts.bold, fontSize: fontSize.sm }}>
        {label}
      </Text>
    </Pressable>
  );
}
