import { useEffect, useRef, useState, type RefObject } from 'react';
import { AccessibilityInfo, type TextInputInstance, type ViewInstance } from 'react-native';

/** Um campo de digitar ou um botão que abre uma escolha, como o de data. */
type FieldTarget = TextInputInstance | ViewInstance;

/**
 * Um campo da tela e o erro dele agora, na ordem em que aparecem. Sem referência, o campo só
 * marca a ordem: se for ele o primeiro com erro, o foco não vai a outro.
 */
export type CheckedField = readonly [
  RefObject<FieldTarget | null> | null,
  string | null | undefined | boolean,
];

const isTextField = (target: FieldTarget): target is TextInputInstance => 'isFocused' in target;

/**
 * Depois de um envio recusado, leva o foco ao primeiro campo com erro: o teclado, num campo de
 * digitar; o leitor de tela, num botão de escolha. O erro é a dica do campo, lida com o rótulo.
 * Espera a tela mostrar os erros antes de procurar.
 */
export function useFocusFirstInvalid(fields: readonly CheckedField[]): () => void {
  const [refusals, setRefusals] = useState(0);
  const latest = useRef(fields);
  useEffect(() => {
    latest.current = fields;
  });
  useEffect(() => {
    if (refusals === 0) return;
    const target = latest.current.find(([, error]) => Boolean(error))?.[0]?.current;
    if (!target) return;
    if (isTextField(target)) target.focus();
    else AccessibilityInfo.sendAccessibilityEvent(target, 'focus');
  }, [refusals]);
  return () => setRefusals((count) => count + 1);
}
