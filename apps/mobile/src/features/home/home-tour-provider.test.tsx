import { act, render, screen } from '@testing-library/react-native';
import { useEffect } from 'react';
import { Platform, StatusBar, Text } from 'react-native';
import { CopilotStep, useCopilot, type TooltipProps } from 'react-native-copilot';
import { HomeTourProvider } from './home-tour-provider';

jest.mock('./home-tour-tooltip', () => ({
  HomeTourTooltip: ({ target }: TooltipProps) =>
    jest
      .requireActual('react')
      .createElement(
        jest.requireActual('react-native').Text,
        { testID: 'target' },
        JSON.stringify(target),
      ),
}));

const CONTROL = { x: 16, y: 100, width: 170, height: 90 };

/** Um controle que se mede como no aparelho: na posição da janela, com a barra de status dentro. */
function Control({ copilot }: { copilot?: { ref: { current: unknown } } }) {
  if (copilot)
    copilot.ref.current = {
      measure: (done: (...at: number[]) => void) =>
        done(0, 0, CONTROL.width, CONTROL.height, CONTROL.x, CONTROL.y),
    };
  return <Text>controle</Text>;
}

function Start() {
  const { start, currentStep } = useCopilot();
  useEffect(() => {
    if (!currentStep) void start('space');
  }, [currentStep, start]);
  return null;
}

afterEach(() => jest.restoreAllMocks());

it('highlights the control where it is, whatever the height of the status bar', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const bar = StatusBar as { currentHeight?: number | undefined };
  const height = bar.currentHeight;
  bar.currentHeight = 48;
  await render(
    <HomeTourProvider>
      <CopilotStep name="space" order={1} text="">
        <Control />
      </CopilotStep>
      <Start />
    </HomeTourProvider>,
  );
  await layOutModal();

  const target = JSON.parse(String((await screen.findByTestId('target')).props.children)) as {
    y: number;
  };
  // Dois pontos de folga em volta do controle.
  expect(target.y).toBe(CONTROL.y - 2);
  bar.currentHeight = height;
  await screen.unmount();
  // O Copilot ainda termina a animação do destaque.
  await new Promise((resolve) => setTimeout(resolve, 500));
});

async function layOutModal() {
  const { root } = screen;
  await act(async () => {
    for (const element of root ? [root, ...root.queryAll(() => true)] : [])
      element.props.onLayout?.({
        nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 800 } },
      });
    await new Promise((resolve) => setTimeout(resolve, 200));
  });
}
