import { useMessages } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { ChevronLeft } from 'lucide-react-native';
import { createContext, useContext, useEffect, useState, type ReactNode, type Ref } from 'react';
import { ScrollView, View, type ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { Button } from './button';
import { KeyboardSpace } from './keyboard-space';
import { Body, Rubric, Title } from './text';

const NoticeContext = createContext<(notice: string | null) => void>(() => {});
const FooterContext = createContext<((footer: ReactNode) => void) | null>(null);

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

/**
 * Prende `footer` ao pé da tela, fora da rolagem, como a barra de publicação do repertório.
 * Fora de uma `Screen` devolve `false`, e quem chama o mostra no próprio lugar.
 */
export function useScreenFooter(footer: ReactNode): boolean {
  const place = useContext(FooterContext);
  useEffect(() => {
    place?.(footer);
  }, [place, footer]);
  useEffect(() => () => place?.(null), [place]);
  return place !== null;
}

interface ScreenProps {
  readonly title: string;
  readonly eyebrow?: string;
  /** Outro cabeçalho no lugar do título, como o do Perfil; a rubrica e a pauta continuam. */
  readonly header?: ReactNode;
  /** Telas de detalhe mostram o caminho de volta no lugar das abas. */
  readonly back?: boolean;
  /** Outro caminho de volta, quando a tela não está na pilha do roteador; sem ele, `router.back`. */
  readonly onBack?: (() => void) | undefined;
  readonly children: ReactNode;
  readonly scrollRef?: Ref<ScrollViewInstance>;
}

export function Screen({ title, eyebrow, header, back, onBack, children, scrollRef }: ScreenProps) {
  const t = useMessages();
  const { colors, spacing } = useTheme();
  const router = useRouter();
  const [notice, setNotice] = useState<string | null>(null);
  const [footer, setFooter] = useState<ReactNode>(null);
  return (
    <KeyboardSpace>
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        <ScrollView
          ref={scrollRef}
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
            {header ?? <Title>{title}</Title>}
            <Staff />
          </View>
          <NoticeContext.Provider value={setNotice}>
            <FooterContext.Provider value={setFooter}>{children}</FooterContext.Provider>
          </NoticeContext.Provider>
        </ScrollView>
        {(notice || footer) && (
          <SafeAreaView
            edges={['bottom']}
            style={{
              gap: spacing[2],
              padding: spacing[4],
              borderTopWidth: 1,
              borderTopColor: colors.border,
              backgroundColor: colors.card,
            }}
          >
            {footer}
            {notice && <Body accessibilityLiveRegion="polite">{notice}</Body>}
          </SafeAreaView>
        )}
      </SafeAreaView>
    </KeyboardSpace>
  );
}

const STAFF_LINES = [0, 1, 2, 3, 4] as const;

/** A pauta: cinco linhas douradas sob o título, como no cancioneiro. É desenho. */
function Staff() {
  const { colors, spacing } = useTheme();
  return (
    <View
      testID="staff"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 44, gap: 2, marginTop: spacing[2] }}
    >
      {STAFF_LINES.map((line) => (
        <View key={line} testID="staff-line" style={{ height: 1, backgroundColor: colors.gold }} />
      ))}
    </View>
  );
}
