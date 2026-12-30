import type { ReactNode } from 'react';
import { KeyboardAvoidingView } from 'react-native';

/**
 * Deixa livre o espaço do teclado. O app desenha de borda a borda, e por isso o Android não
 * encolhe a janela: sem isto o teclado cobre o campo em uso.
 */
export function KeyboardSpace({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView testID="keyboard-space" behavior="padding" style={{ flex: 1 }}>
      {children}
    </KeyboardAvoidingView>
  );
}
