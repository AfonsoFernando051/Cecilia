import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { Body, Title } from '../ui/text';

export function ConfigurationProblem({ message }: { message: string }) {
  const { colors, spacing } = useTheme();
  return (
    <SafeAreaView
      style={{ flex: 1, gap: spacing[3], padding: spacing[4], backgroundColor: colors.background }}
    >
      <Title>Configuração incompleta</Title>
      <Body accessibilityRole="alert">{message}</Body>
    </SafeAreaView>
  );
}
