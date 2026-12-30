import { Text, type ColorValue } from 'react-native';
import { fonts, useTheme } from '../theme/theme';

interface TabLabelProps {
  readonly color: ColorValue;
  /** Ao lado do ícone nas telas largas. */
  readonly position: 'beside-icon' | 'below-icon';
  readonly children: string;
}

/** O nome da aba, inteiro: com seis abas e a fonte aumentada, diminui em vez de ser cortado. */
export function TabLabel({ color, position, children }: TabLabelProps) {
  const { spacing } = useTheme();
  return (
    <Text
      numberOfLines={1}
      adjustsFontSizeToFit
      minimumFontScale={0.7}
      style={{
        color,
        fontFamily: fonts.bold,
        fontSize: 11,
        textAlign: 'center',
        marginStart: position === 'beside-icon' ? spacing[2] : 0,
      }}
    >
      {children}
    </Text>
  );
}
