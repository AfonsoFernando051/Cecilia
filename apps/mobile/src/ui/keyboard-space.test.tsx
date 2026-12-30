import { fireEvent, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { fakeKeyboard } from '../test/fake-keyboard';
import { renderApp } from '../test/render-app';
import { BottomSheet } from './bottom-sheet';
import { Screen } from './screen';

const WINDOW = { x: 0, y: 0, width: 400, height: 800 };

describe('the space of the keyboard (DEM-173)', () => {
  let keyboard: ReturnType<typeof fakeKeyboard>;
  beforeEach(() => {
    keyboard = fakeKeyboard();
  });
  afterEach(() => keyboard.restore());

  it.each([
    [
      'the sheet',
      <BottomSheet key="sheet" title="Salvar" onClose={() => undefined}>
        <Text>Conteúdo</Text>
      </BottomSheet>,
    ],
    [
      'the screen',
      <Screen key="screen" title="Novo evento">
        <Text>Conteúdo</Text>
      </Screen>,
    ],
  ])('keeps %s above the open keyboard and gives the space back', async (_name, content) => {
    await renderApp(content);
    const space = screen.getByTestId('keyboard-space');
    await fireEvent(space, 'layout', { nativeEvent: { layout: WINDOW }, persist: () => undefined });

    await keyboard.open(500);
    expect(screen.getByTestId('keyboard-space')).toHaveStyle({ paddingBottom: 300 });

    await keyboard.close();
    expect(screen.getByTestId('keyboard-space')).toHaveStyle({ paddingBottom: 0 });
  });
});
