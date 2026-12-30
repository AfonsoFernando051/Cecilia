import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { CopilotProvider } from 'react-native-copilot';
import { HomeTourTooltip } from './home-tour-tooltip';

const HiddenStepNumber = () => null;

/** O Copilot escurece a tela e mede o destaque; o cartão se posiciona sozinho, na tela inteira. */
export function HomeTourProvider({ children }: { readonly children: ReactNode }) {
  return (
    <CopilotProvider
      overlay="svg"
      tooltipComponent={HomeTourTooltip}
      tooltipStyle={styles.wholeScreen}
      stepNumberComponent={HiddenStepNumber}
      arrowSize={0}
      // O app desenha de borda a borda. Sem isto, o Copilot subiria o destaque a altura da barra de
      // status, que muda de aparelho para aparelho.
      androidStatusBarVisible
    >
      {children}
    </CopilotProvider>
  );
}

const styles = StyleSheet.create({
  wholeScreen: {
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    maxWidth: '100%',
    paddingTop: 0,
    paddingHorizontal: 0,
    borderRadius: 0,
    backgroundColor: 'transparent',
  },
});
