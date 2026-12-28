import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Text } from 'react-native';
import { CopilotProvider, useCopilot } from 'react-native-copilot';
import { renderApp } from '../../test/render-app';
import { HomeShortcuts } from './home-shortcuts';
import { homeTourStep, HOME_TOUR_STEPS } from './home-tour-steps';
import { ptBR } from '@missa/i18n';

function Registered() {
  return <Text>{`passos: ${useCopilot().totalStepsNumber}`}</Text>;
}

it('orders the steps as the controls appear and takes the text from the catalog', () => {
  const steps = HOME_TOUR_STEPS.map((name) => homeTourStep(name, ptBR));

  expect(steps.map(({ order }) => order)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  for (const { text } of steps) expect(text).not.toBe('');
});

it('makes a step of each shortcut the tour presents and waits for the last to be measured', async () => {
  const ready = jest.fn();
  await renderApp(
    <CopilotProvider>
      <HomeShortcuts onReady={ready} />
      <Registered />
    </CopilotProvider>,
  );

  await waitFor(() => expect(screen.getByText('passos: 5')).toBeTruthy());
  await fireEvent(screen.getByRole('link', { name: 'Buscar músicas' }), 'layout');
  expect(ready).not.toHaveBeenCalled();
  await fireEvent(screen.getByRole('link', { name: 'Treino vocal' }), 'layout');
  expect(ready).toHaveBeenCalledTimes(1);
});
