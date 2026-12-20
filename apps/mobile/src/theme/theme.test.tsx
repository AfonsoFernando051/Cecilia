import { nativeTheme } from '@missa/design-tokens';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { Pressable, StatusBar, Text } from 'react-native';
import { ThemeProvider, ThemeScope, useThemeContext, type AppearanceStore } from './theme';

function Probe({ id = 'probe' }: { id?: string }) {
  const { theme, preference, setPalette, setPreference } = useThemeContext();
  return (
    <>
      <Text testID={id}>{`${preference} ${theme.name} ${theme.palette}`}</Text>
      <Pressable accessibilityRole="button" onPress={() => setPalette('teal')}>
        <Text>azul</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => setPreference('dark')}>
        <Text>escuro</Text>
      </Pressable>
    </>
  );
}

function fakeStore(read: AppearanceStore['read']) {
  const write = jest.fn<Promise<void>, Parameters<AppearanceStore['write']>>(async () => {});
  return { read, write };
}

const shown = (id = 'probe') => screen.getByTestId(id).props.children as string;

describe('ThemeProvider', () => {
  it('restores the remembered mode and palette', async () => {
    const store = fakeStore(async () => ({ preference: 'dark', palette: 'green' }));

    await render(
      <ThemeProvider store={store}>
        <Probe />
      </ThemeProvider>,
    );

    expect(shown()).toBe('dark dark green');
  });

  it('remembers each choice together with the other', async () => {
    const store = fakeStore(async () => ({}));
    await render(
      <ThemeProvider store={store}>
        <Probe />
      </ThemeProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'azul' }));
    await fireEvent.press(screen.getByRole('button', { name: 'escuro' }));

    expect(store.write).toHaveBeenLastCalledWith({ preference: 'dark', palette: 'teal' });
  });

  it('does not let a late read undo what the person just chose', async () => {
    let finishReading = () => {};
    const store = fakeStore(
      () =>
        new Promise((resolve) => {
          finishReading = () => resolve({ palette: 'green' });
        }),
    );
    await render(
      <ThemeProvider store={store}>
        <Probe />
      </ThemeProvider>,
    );

    await fireEvent.press(screen.getByRole('button', { name: 'azul' }));
    await act(async () => finishReading());

    expect(shown()).toBe('system light teal');
  });

  it('keeps working with the defaults when the device storage fails', async () => {
    const failure = async () => {
      throw new Error('indisponível');
    };
    await render(
      <ThemeProvider store={{ read: failure, write: failure }}>
        <Probe />
      </ThemeProvider>,
    );
    expect(shown()).toBe('system light cecilia');

    await fireEvent.press(screen.getByRole('button', { name: 'azul' }));

    expect(shown()).toBe('system light teal');
  });

  it('keeps the chosen palette inside a scope with a fixed mode', async () => {
    const store = fakeStore(async () => ({ palette: 'classic' }));

    await render(
      <ThemeProvider store={store}>
        <ThemeScope name="dark">
          <Probe id="scoped" />
        </ThemeScope>
      </ThemeProvider>,
    );

    expect(shown('scoped')).toBe(`system dark ${nativeTheme('dark', 'classic').palette}`);
  });
});

describe('status bar', () => {
  afterEach(() => jest.restoreAllMocks());

  /** Estilo mais recente pedido ao sistema pela barra de status. */
  function watchStatusBar() {
    const push = jest.spyOn(StatusBar, 'pushStackEntry');
    const replace = jest.spyOn(StatusBar, 'replaceStackEntry');
    return () => (replace.mock.calls.at(-1)?.[1] ?? push.mock.calls.at(-1)?.[0])?.barStyle;
  }

  it('keeps the clock and icons readable when the mode differs from the phone', async () => {
    const barStyle = watchStatusBar();
    await render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );
    expect(barStyle()).toBe('dark-content');

    await fireEvent.press(screen.getByRole('button', { name: 'escuro' }));

    expect(barStyle()).toBe('light-content');
  });
});
