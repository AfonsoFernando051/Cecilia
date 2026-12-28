import { fireEvent, screen } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { HomeTourTooltip } from './home-tour-tooltip';

const mockCopilot = {
  currentStep: { name: 'library', text: 'Texto da etapa' },
  currentStepNumber: 1,
  totalStepsNumber: 8,
  isFirstStep: true,
  isLastStep: false,
  goToPrev: jest.fn(),
  goToNext: jest.fn(),
  stop: jest.fn(),
};

jest.mock('react-native-copilot', () => ({ useCopilot: () => mockCopilot }));
beforeEach(() => jest.clearAllMocks());

it('shows the step and offers next or skip on the first step', async () => {
  await renderApp(<HomeTourTooltip />);
  expect(screen.getByText('Passo 1 de 8')).toBeTruthy();
  expect(screen.getByRole('header', { name: 'Biblioteca de cifras' })).toBeTruthy();
  expect(screen.getByText('Texto da etapa')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Próximo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
  expect(mockCopilot.goToNext).toHaveBeenCalledTimes(1);
  expect(mockCopilot.stop).toHaveBeenCalledTimes(1);
});

it('offers back and finish on the last step', async () => {
  mockCopilot.currentStepNumber = 8;
  mockCopilot.isFirstStep = false;
  mockCopilot.isLastStep = true;
  await renderApp(<HomeTourTooltip />);
  expect(screen.getByText('Passo 8 de 8')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Próximo' })).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Concluir' }));
  expect(mockCopilot.goToPrev).toHaveBeenCalledTimes(1);
  expect(mockCopilot.stop).toHaveBeenCalledTimes(1);
});
