import { TextInput } from 'react-native';

interface FocusedField {
  readonly props?: { readonly accessibilityLabel?: string };
}

/**
 * Acompanha o foco que o código leva aos campos de texto. O `focus` do campo simulado é o mesmo
 * para todos, e guarda em que campo foi chamado; a função devolvida diz o rótulo do último.
 */
export function watchFieldFocus(): () => string | undefined {
  const focus = jest.spyOn(TextInput.prototype as unknown as { focus: () => void }, 'focus');
  focus.mockClear();
  return () => (focus.mock.contexts.at(-1) as FocusedField | undefined)?.props?.accessibilityLabel;
}
