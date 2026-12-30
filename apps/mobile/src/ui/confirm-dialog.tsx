import { useMessages } from '@missa/app-core';
import { useState } from 'react';
import { Modal, View } from 'react-native';
import { useTheme } from '../theme/theme';
import { Button, type ButtonVariant } from './button';
import { Body, Heading } from './text';

interface ConfirmDialogProps {
  readonly title: string;
  readonly message: string;
  readonly confirmLabel: string;
  readonly confirmVariant?: ButtonVariant;
  readonly onConfirm: () => void;
  /** Outra saída, ao lado da confirmação. */
  readonly alternative?: { readonly label: string; readonly onPress: () => void };
  readonly onClose: () => void;
}

/** Pergunta antes de uma ação que muda dados compartilhados; aberta por quem a mostra. */
export function ConfirmDialog(props: ConfirmDialogProps) {
  const t = useMessages();
  const { colors, spacing, radius } = useTheme();
  const { alternative } = props;
  return (
    <Modal transparent animationType="fade" onRequestClose={props.onClose}>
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
          {alternative && (
            <Button
              label={alternative.label}
              onPress={() => {
                props.onClose();
                alternative.onPress();
              }}
            />
          )}
          <Button
            label={props.confirmLabel}
            variant={props.confirmVariant}
            onPress={() => {
              props.onClose();
              props.onConfirm();
            }}
          />
          <Button label={t.common.back} variant="outline" onPress={props.onClose} />
        </View>
      </View>
    </Modal>
  );
}

interface ConfirmButtonProps extends Omit<ConfirmDialogProps, 'onClose'> {
  readonly label: string;
  readonly variant?: ButtonVariant;
  readonly disabled?: boolean;
  /** Substitui, para o leitor de tela, o rótulo do botão que abre a confirmação. */
  readonly accessibilityLabel?: string;
}

/** Botão que pede confirmação antes de uma ação que muda dados compartilhados. */
export function ConfirmButton({
  label,
  variant,
  disabled,
  accessibilityLabel,
  ...dialog
}: ConfirmButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        label={label}
        variant={variant}
        disabled={disabled}
        {...(accessibilityLabel ? { accessibilityLabel } : {})}
        onPress={() => setOpen(true)}
      />
      {open && <ConfirmDialog {...dialog} onClose={() => setOpen(false)} />}
    </>
  );
}
