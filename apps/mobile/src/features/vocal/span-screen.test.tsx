import { fireEvent, screen } from '@testing-library/react-native';
import { fakeMicrophone, visibleApp } from '../../test/fake-microphone';
import { renderApp } from '../../test/render-app';
import { items } from '../../test/secure-store-mock';
import { SpanScreen } from './span-screen';
import { VocalPlayer } from './vocal-player';

const KEY = 'missa.vocal';
const LA_2 = 110;
const MI_4 = 329.63;
const stored = () => (JSON.parse(items.get(KEY) ?? '{}') as { span?: unknown }).span;
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('SpanScreen', () => {
  it('measures the lowest and the highest held notes, and keeps them when the person agrees', async () => {
    const microphone = fakeMicrophone();
    await renderApp(<SpanScreen />, {
      microphone: microphone.source,
      appVisibility: visibleApp,
    });
    expect(microphone.start).not.toHaveBeenCalled();

    await press('Medir com o microfone');
    await microphone.allow();
    await microphone.play(LA_2, 1);
    expect(screen.getByText('Mais grave até agora: Lá 2')).toBeTruthy();
    await press('Esta é a mais grave');
    await microphone.play(MI_4, 1);
    await press('Esta é a mais aguda');
    expect(microphone.stop()).toHaveBeenCalledTimes(1);

    expect(screen.getByText(/Medimos Lá 2 a Mi 4. Ainda falta guardar/)).toBeTruthy();
    expect(screen.getByText(/fica entre a de baixo e a de barítono/)).toBeTruthy();
    await press('Usar esta extensão');

    expect(screen.getByText(/fica entre a de baixo e a de barítono/)).toBeTruthy();
    expect(stored()).toEqual({ lowest: 45, highest: 64 });
    expect(screen.getByText('Sua extensão: Lá 2 a Mi 4')).toBeTruthy();
  });

  it('offers the notes by hand to who refused the microphone', async () => {
    const microphone = fakeMicrophone();
    await renderApp(<SpanScreen />, { microphone: microphone.source, appVisibility: visibleApp });
    await press('Medir com o microfone');
    await microphone.refuse('denied');

    await press('Usar esta extensão');

    expect(stored()).toEqual({ lowest: 52, highest: 70 });
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('takes the place of the voice choice in the exercises', async () => {
    items.set(KEY, JSON.stringify({ span: { lowest: 45, highest: 64 } }));
    await renderApp(<VocalPlayer id="scales" />);

    expect(await screen.findByText('Sua extensão: Lá 2 a Mi 4')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Grave' })).toBeNull();
  });

  it('goes back to low, medium or high', async () => {
    items.set(KEY, JSON.stringify({ span: { lowest: 45, highest: 64 } }));
    await renderApp(<SpanScreen />);
    await screen.findByText('Sua extensão: Lá 2 a Mi 4');

    await press('Voltar para grave, média ou aguda');

    expect(stored()).toBeNull();
  });
});
