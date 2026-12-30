import { useMessages } from '@missa/app-core';
import { usePreventRemove } from 'expo-router';
import { useState } from 'react';
import { Alert } from 'react-native';

/**
 * Com edição do repertório não salva, "Voltar", o gesto e o voltar do Android perguntam antes de
 * descartar. Abrir outra tela por cima não pergunta: o evento continua na pilha.
 */
export function useConfirmLeaving(unsaved: boolean) {
  const t = useMessages();
  const [leaving, setLeaving] = useState(false);
  usePreventRemove(unsaved && !leaving, ({ repeat }) =>
    Alert.alert(t.setlist.leaveUnsavedTitle, t.setlist.leaveUnsavedMessage, [
      { text: t.common.back, style: 'cancel' },
      {
        text: t.setlist.leaveUnsaved,
        style: 'destructive',
        onPress: () => {
          setLeaving(true);
          repeat();
        },
      },
    ]),
  );
}
