import { useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Modal, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { Button, type ButtonVariant } from './button';
import { Body, Heading } from './text';

interface ConfirmButtonProps {
  readonly label: string;
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly onConfirm: () => void;
  readonly variant?: ButtonVariant;
  readonly confirmVariant?: ButtonVariant;
  readonly disabled?: boolean;
  /** Substitui, para o leitor de tela, o rótulo do botão que abre a confirmação. */
  readonly accessibilityLabel?: string;
}

/** Botão que pede confirmação antes de uma ação que muda dados compartilhados. */
export function ConfirmButton(props: ConfirmButtonProps) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={props.label}
        variant={props.variant}
        disabled={props.disabled}
        {...(props.accessibilityLabel ? { accessibilityLabel: props.accessibilityLabel } : {})}
        onPress={() => setOpen(true)}
      />
      {open && (
        <Modal transparent animationType="fade" onRequestClose={() => setOpen(false)}>
          <View
            style={{
              flex: 1,
              justifyContent: 'center',
              padding: spacing[4],
              backgroundColor: 'rgba(0,0,0,0.5)',
            }}
          >
            <View
              accessibilityViewIsModal
              style={{
                gap: spacing[3],
                padding: spacing[5],
                borderRadius: radius.xxl,
                backgroundColor: colors.card,
              }}
            >
              <Heading>{props.title}</Heading>
              <Body>{props.message}</Body>
              <Button
                label={props.confirmLabel}
                variant={props.confirmVariant}
                onPress={() => {
                  setOpen(false);
                  props.onConfirm();
                }}
              />
              <Button label={t.common.back} variant="outline" onPress={() => setOpen(false)} />
            </View>
          </View>
        </Modal>
      )}
    </>
  );
}
