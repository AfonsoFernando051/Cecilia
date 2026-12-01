import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { Button } from './button';
import { Rubric, Title } from './text';

interface ScreenProps {
  readonly title: string;
  readonly eyebrow?: string;
  /** Telas de detalhe mostram o caminho de volta no lugar das abas. */
  readonly back?: boolean;
  readonly children: ReactNode;
}

export function Screen({ title, eyebrow, back, children }: ScreenProps) {
  const { colors, spacing } = useTheme();
  const router = useRouter();
  return (
    <SafeAreaView
      edges={['top', 'left', 'right']}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: '100%',
          maxWidth: 720,
          alignSelf: 'center',
          gap: spacing[4],
          padding: spacing[4],
          paddingBottom: spacing[12],
        }}
      >
        {back && (
          <View style={{ alignSelf: 'flex-start' }}>
            <Button label="Voltar" variant="ghost" icon={ChevronLeft} onPress={router.back} />
          </View>
        )}
        <View style={{ gap: spacing[1] }}>
          {eyebrow && <Rubric>{eyebrow}</Rubric>}
          <Title>{title}</Title>
          <View style={{ width: spacing[10], height: 2, backgroundColor: colors.gold }} />
        </View>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
