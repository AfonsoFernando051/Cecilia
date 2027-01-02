import {
  useMessages,
  type TemplateSharingView,
  type useMomentTemplateActions,
} from '@missa/app-core';
import type { MomentTemplate } from '@missa/domain';
import { useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Button } from '../../ui/button';
import { ConfirmDialog } from '../../ui/confirm-dialog';

interface TemplateSharingActionsProps {
  readonly template: MomentTemplate;
  readonly view: TemplateSharingView;
  readonly actions: ReturnType<typeof useMomentTemplateActions>;
}

/** Enviar a todos, cancelar o envio ou parar de compartilhar (BR78). */
export function TemplateSharingActions({ template, view, actions }: TemplateSharingActionsProps) {
  const t = useMessages();
  const { spacing } = useTheme();
  const [asking, setAsking] = useState<'send' | 'stop' | null>(null);
  const { id, name } = template;
  const { send, canCancel, canStop } = view;
  const texts = t.momentTemplates.sharing;
  const close = () => setAsking(null);
  return (
    <View style={{ gap: spacing[2] }}>
      {send && (
        <Button
          label={send}
          accessibilityLabel={texts.named(send, name)}
          variant="outline"
          disabled={actions.pending}
          onPress={() => setAsking('send')}
        />
      )}
      {canCancel && (
        <Button
          label={texts.cancel}
          accessibilityLabel={texts.named(texts.cancel, name)}
          variant="outline"
          disabled={actions.pending}
          onPress={() => void actions.cancelSubmission(id)}
        />
      )}
      {canStop && (
        <Button
          label={texts.stop}
          accessibilityLabel={texts.named(texts.stop, name)}
          variant="outline"
          disabled={actions.pending}
          onPress={() => setAsking('stop')}
        />
      )}
      {asking === 'send' && send && (
        <ConfirmDialog
          title={send}
          message={`${canStop ? texts.updateExplanation : texts.shareExplanation}\n\n${texts.peopleWarning}`}
          confirmLabel={texts.send}
          onConfirm={() => void actions.submit(id)}
          onClose={close}
        />
      )}
      {asking === 'stop' && (
        <ConfirmDialog
          title={texts.stop}
          message={texts.stopQuestion(name)}
          confirmLabel={texts.stop}
          onConfirm={() => void actions.stopSharing(id)}
          onClose={close}
        />
      )}
    </View>
  );
}
