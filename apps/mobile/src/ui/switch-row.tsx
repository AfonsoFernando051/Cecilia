import { View } from 'react-native';
import { useTheme } from '../theme/theme';
import { Body } from './text';
import { ThemedSwitch } from './themed-switch';

interface SwitchRowProps {
  readonly label: string;
  readonly value: boolean;
  readonly onChange: (value: boolean) => void;
  /** Rótulo lido pelo leitor de tela quando precisa de mais contexto. */
  readonly accessibilityLabel?: string;
}

export function SwitchRow({ label, value, onChange, accessibilityLabel }: SwitchRowProps) {
  const { spacing, touchTarget } = useTheme();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget,
      }}
    >
      <ThemedSwitch
        accessibilityLabel={accessibilityLabel ?? label}
        value={value}
        onValueChange={onChange}
      />
      <Body importantForAccessibility="no" style={{ flex: 1 }}>
        {label}
      </Body>
    </View>
  );
}
