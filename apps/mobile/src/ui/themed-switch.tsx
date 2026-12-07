import { Switch, type SwitchProps } from 'react-native';
import { useTheme } from '../theme/theme';

type ThemedSwitchProps = Omit<SwitchProps, 'trackColor' | 'thumbColor'>;

/** Chave nas cores da paleta; sem isto o sistema usa as dele. */
export function ThemedSwitch(props: ThemedSwitchProps) {
  const { colors } = useTheme();
  return (
    <Switch
      {...props}
      trackColor={{ true: colors.primary, false: colors.input }}
      thumbColor={props.value ? colors.primaryForeground : colors.card}
    />
  );
}
