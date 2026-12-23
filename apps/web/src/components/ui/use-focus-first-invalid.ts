import { useEffect, useRef, useState } from 'react';

/**
 * Depois de um envio recusado, leva o foco ao primeiro campo marcado com `aria-invalid`. O
 * leitor de tela anuncia o rótulo e o erro ligado ao campo; os demais erros são lidos quando
 * a pessoa chega a cada campo. Espera a renderização com os erros antes de procurar.
 */
export function useFocusFirstInvalid() {
  const formRef = useRef<HTMLFormElement>(null);
  const [refusals, setRefusals] = useState(0);
  useEffect(() => {
    if (refusals === 0) return;
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [refusals]);
  return { formRef, focusFirstInvalid: () => setRefusals((count) => count + 1) };
}
