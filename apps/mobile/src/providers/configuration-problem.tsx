import { useMessages } from '@missa/app-core';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { Body, Title } from '../ui/text';

export function ConfigurationProblem({ message }: { message: string }) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  return (
    <SafeAreaView
      style={{ flex: 1, gap: spacing[3], padding: spacing[4], backgroundColor: colors.background }}
    >
      <Title>{t.common.incompleteConfiguration}</Title>
      <Body accessibilityRole="alert">{message}</Body>
    </SafeAreaView>
  );
}
