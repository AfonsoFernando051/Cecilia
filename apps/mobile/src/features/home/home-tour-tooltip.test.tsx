import { act, fireEvent, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { renderApp } from '../../test/render-app';
import { HomeTourTooltip } from './home-tour-tooltip';

const mockCopilot = {
  currentStep: {
    name: 'library',
    text: 'Texto da etapa',
    measure: async () => ({ x: 0, y: 0, width: 0, height: 0 }),
  },
  currentStepNumber: 1,
  totalStepsNumber: 8,
  isFirstStep: true,
  isLastStep: false,
  goToPrev: jest.fn(),
  goToNext: jest.fn(),
  goToNth: jest.fn(),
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

/** Redesenha o cartão dentro dos provedores, como quando o passo ou a tela muda. */
function Redrawn({
  targets,
}: {
  targets: readonly { x: number; y: number; width: number; height: number }[];
}) {
  const [at, setAt] = useState(0);
  return (
    <>
      <Text onPress={() => setAt(at + 1)}>redesenhar</Text>
      <HomeTourTooltip target={targets[at]} />
    </>
  );
}
const redraw = () => fireEvent.press(screen.getByText('redesenhar'));

describe('a highlight measured before the scrolling settled (DEM-175)', () => {
  const place = { x: 16, y: 300, width: 170, height: 100 };
  // O Copilot entrega o destaque com dois pontos de folga em volta do controle.
  const highlight = { x: 14, y: 298, width: 174, height: 104 };
  const wait = (ms: number) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));
  const step = (measure: () => Promise<typeof place>) =>
    Object.assign(mockCopilot, {
      currentStep: { name: 'library', text: 'Texto da etapa', measure },
      currentStepNumber: 3,
    });
  const plain = { ...mockCopilot };
  afterEach(() => void Object.assign(mockCopilot, plain));

  it('is measured again when the control has moved', async () => {
    step(async () => place);
    await renderApp(<HomeTourTooltip target={{ ...highlight, y: 700 }} />);
    await wait(400);

    expect(mockCopilot.goToNth).toHaveBeenCalledWith(3);
  });

  it('is left alone when it is already on the control', async () => {
    step(async () => place);
    await renderApp(<HomeTourTooltip target={highlight} />);
    await wait(400);

    expect(mockCopilot.goToNth).not.toHaveBeenCalled();
  });
});

describe('the place of the card', () => {
  const card = () => StyleSheet.flatten(screen.getByTestId('home-tour-card').props.style);
  const on = (width: number, height: number, fontScale = 1) =>
    jest
      .spyOn(jest.requireActual('react-native'), 'useWindowDimensions')
      .mockReturnValue({ width, height, fontScale, scale: 2 });
  const left = { x: 16, y: 60, width: 170, height: 100 };

  afterEach(() => jest.restoreAllMocks());

  it('is the same for controls on the left and on the right of the phone', async () => {
    on(360, 800);
    await renderApp(<Redrawn targets={[left, { ...left, x: 190 }]} />);
    const before = card();
    await redraw();

    expect(card()).toEqual(before);
    expect(before).toMatchObject({ marginLeft: 16, width: 328 });
  });

  it('never covers the control nor leaves the screen', async () => {
    on(360, 640, 1.3);
    await renderApp(<HomeTourTooltip target={left} />);

    expect(card().maxHeight).toBeLessThanOrEqual(640 - 160 - 32);
  });

  it('goes beside the control on a phone lying down', async () => {
    on(800, 360);
    await renderApp(<HomeTourTooltip target={left} />);

    expect(card()).toMatchObject({ marginLeft: 202, width: 400 });
  });

  it('is measured again when the device turns', async () => {
    const size = on(360, 800);
    await renderApp(<Redrawn targets={[left, left]} />);
    expect(mockCopilot.goToNth).not.toHaveBeenCalled();

    size.mockReturnValue({ width: 800, height: 360, fontScale: 1, scale: 2 });
    await redraw();

    expect(mockCopilot.goToNth).toHaveBeenCalledTimes(1);
    expect(mockCopilot.goToNth).toHaveBeenCalledWith(mockCopilot.currentStepNumber);
  });
});
