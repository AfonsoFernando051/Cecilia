import { useMessages } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { Button } from './button';
import { Body, Rubric, Title } from './text';

const NoticeContext = createContext<(notice: string | null) => void>(() => {});

/**
 * Mostra um aviso no rodapé da tela, fora da rolagem: continua à vista mesmo que o
 * conteúdo se mova. `null` o retira.
 */
export function useScreenNotice(notice: string | null) {
  const show = useContext(NoticeContext);
  useEffect(() => {
    show(notice);
    return () => show(null);
  }, [show, notice]);
}

interface ScreenProps {
  readonly title: string;
  readonly eyebrow?: string;
  /** Telas de detalhe mostram o caminho de volta no lugar das abas. */
  readonly back?: boolean;
  /** Outro caminho de volta, quando a tela não está na pilha do roteador; sem ele, `router.back`. */
  readonly onBack?: (() => void) | undefined;
  readonly children: ReactNode;
}

export function Screen({ title, eyebrow, back, onBack, children }: ScreenProps) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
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
            <Button
              label={t.common.back}
              variant="ghost"
              icon={ChevronLeft}
              onPress={onBack ?? router.back}
            />
          </View>
        )}
        <View style={{ gap: spacing[1] }}>
          {eyebrow && <Rubric>{eyebrow}</Rubric>}
          <Title>{title}</Title>
          <View style={{ width: spacing[10], height: 2, backgroundColor: colors.gold }} />
        </View>
        <NoticeContext.Provider value={setNotice}>{children}</NoticeContext.Provider>
      </ScrollView>
      {notice && (
        <SafeAreaView
          edges={['bottom']}
          style={{
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.card,
          }}
        >
          <Body accessibilityLiveRegion="polite" style={{ padding: spacing[4] }}>
            {notice}
          </Body>
        </SafeAreaView>
      )}
    </SafeAreaView>
  );
}
