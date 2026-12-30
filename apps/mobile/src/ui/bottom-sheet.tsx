import { useMessages } from '@missa/app-core';
import type { ReactNode } from 'react';
import { Modal, ScrollView, View, type DimensionValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/theme';
import { Button } from './button';
import { KeyboardSpace } from './keyboard-space';
import { Heading } from './text';

interface BottomSheetProps {
  readonly title: string;
  readonly onClose: () => void;
  readonly closeDisabled?: boolean;
  /** Outro nome para o botão de fechar, como "Voltar" ao desistir de uma ação. */
  readonly closeLabel?: string;
  readonly children: ReactNode;
  readonly maxHeight?: DimensionValue;
  readonly testID?: string;
}

/** Folha inferior sobre a tela, com título, conteúdo rolável e o botão de fechar. */
export function BottomSheet(props: BottomSheetProps) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
  const insets = useSafeAreaInsets();
  const requestClose = () => {
    if (!props.closeDisabled) props.onClose();
  };
  return (
    <Modal transparent animationType="slide" onRequestClose={requestClose}>
      <KeyboardSpace>
        <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View
            testID={props.testID}
            accessibilityViewIsModal
            style={{
              maxHeight: props.maxHeight ?? '90%',
              gap: spacing[3],
              padding: spacing[4],
              // A folha vai até a borda da tela, por baixo dos botões de navegação do sistema.
              paddingBottom: spacing[4] + insets.bottom,
              backgroundColor: colors.card,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
            }}
          >
            <Heading>{props.title}</Heading>
            <ScrollView>{props.children}</ScrollView>
            <Button
              label={props.closeLabel ?? t.common.close}
              variant="outline"
              disabled={props.closeDisabled}
              onPress={requestClose}
            />
          </View>
        </View>
      </KeyboardSpace>
    </Modal>
  );
}
