import { fireEvent, screen, within } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { VocalScreen } from './vocal-screen';

describe('VocalScreen', () => {
  it('offers the warm-up routines with how long each one takes', async () => {
    await renderApp(<VocalScreen />);

    expect(screen.getByRole('header', { name: 'Treino vocal' })).toBeTruthy();
    const routines = screen.getByTestId('vocal-routines');
    const links = within(routines).getAllByRole('link');
    expect(links.map((link) => link.props.accessibilityLabel)).toEqual([
      'Antes do evento, 8 min',
      'Rápido, 3 min',
      'Completo, 15 min',
      'Desaquecer, 3 min',
    ]);
    await fireEvent.press(within(routines).getByRole('link', { name: 'Antes do evento, 8 min' }));
    expect(router.push).toHaveBeenCalledWith('/vocal/before-event');
  });

  it('offers the tracks to develop the voice, with the level the person is at', async () => {
    await renderApp(<VocalScreen />);

    const tracks = screen.getByTestId('vocal-tracks');
    // As seis trilhas e a extensão da pessoa.
    expect(within(tracks).getAllByRole('link')).toHaveLength(7);
    expect(
      within(tracks).getByRole('link', { name: 'Minha extensão, Descubra em um minuto' }),
    ).toBeTruthy();
    await fireEvent.press(within(tracks).getByRole('link', { name: 'Extensão, Nível 1 de 5' }));
    expect(router.push).toHaveBeenCalledWith('/vocal/range');
  });

  it('offers each exercise on its own, for a free moment', async () => {
    await renderApp(<VocalScreen />);

    const exercises = screen.getByTestId('vocal-exercises');
    expect(within(exercises).getAllByRole('link')).toHaveLength(6);
    await fireEvent.press(within(exercises).getByRole('link', { name: 'Sirene' }));
    expect(router.push).toHaveBeenCalledWith('/vocal/siren');
  });

  it('turns off the suggestion before the events, on this device', async () => {
    const { unmount } = await renderApp(<VocalScreen />);
    const toggle = screen.getByRole('switch', { name: 'Sugerir antes dos eventos' });
    expect(toggle.props.value).toBe(true);

    await fireEvent(toggle, 'valueChange', false);
    expect(screen.getByRole('switch', { name: 'Sugerir antes dos eventos' }).props.value).toBe(
      false,
    );
    await unmount();

    await renderApp(<VocalScreen />);
    expect(
      (await screen.findByRole('switch', { name: 'Sugerir antes dos eventos' })).props.value,
    ).toBe(false);
  });
});
