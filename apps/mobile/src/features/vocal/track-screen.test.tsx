import type { NotePlayer } from '@missa/app-core';
import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { fakeMicrophone, visibleApp } from '../../test/fake-microphone';
import { items } from '../../test/secure-store-mock';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { NotePlayerProvider } from './note-player';
import { TrackScreen } from './track-screen';

const KEY = 'missa.vocal';
const player: NotePlayer = { play: () => () => undefined };

const show = (track: Parameters<typeof TrackScreen>[0]['track']) =>
  renderApp(
    <NotePlayerProvider player={player}>
      <TrackScreen track={track} />
    </NotePlayerProvider>,
  );

const stored = () =>
  (JSON.parse(items.get(KEY) ?? '{}') as { progress?: Record<string, unknown> }).progress;

describe('TrackScreen', () => {
  afterEach(() => jest.useRealTimers());

  it('says what the track trains, its level and its exercises before starting', async () => {
    await show('vibrato');

    expect(screen.getByRole('header', { name: 'Vibrato' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Nível 1' }).props.accessibilityState.selected).toBe(
      true,
    );
    expect(screen.getByText('0 de 3 treinos confortáveis neste nível')).toBeTruthy();
    const exercises = screen.getByTestId('track-exercises');
    expect(within(exercises).getAllByRole('link')).toHaveLength(3);
    await fireEvent.press(within(exercises).getByRole('link', { name: 'Onda lenta' }));
    expect(router.push).toHaveBeenCalledWith('/vocal/slow-wave');
  });

  it('lets the person choose another level and remembers it', async () => {
    await show('vibrato');

    await fireEvent.press(screen.getByRole('button', { name: 'Nível 2' }));

    expect(screen.getByRole('link', { name: 'Onda que acelera' })).toBeTruthy();
    expect(stored()).toMatchObject({ vibrato: { level: 1 } });
  });

  it('opens the next levels of the range only by practicing', async () => {
    await show('range');

    expect(screen.queryByRole('button', { name: 'Nível 2' })).toBeNull();
    expect(screen.getByText('Os próximos níveis abrem com treinos confortáveis.')).toBeTruthy();
  });

  it('does not promise more levels at the last one', async () => {
    items.set(
      KEY,
      JSON.stringify({ progress: { range: { level: 4, comfortable: 0, countedOn: null } } }),
    );
    await show('range');

    await screen.findByRole('button', { name: 'Nível 5' });
    expect(screen.queryByText(/próximos níveis/)).toBeNull();
  });

  it('trains the level and counts a comfortable session', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    await show('registers');
    await fireEvent.press(screen.getByRole('button', { name: 'Treinar por 4 min' }));
    expect(screen.getByText('Passagem · Nível 1 de 3')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));
    for (let part = 0; part < 3; part += 1) {
      await act(async () => jest.advanceTimersByTime(90_000));
    }

    expect(screen.getByRole('header', { name: 'Treino feito' })).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Confortável' }));

    expect(screen.getByText('Treino contado. Volte outro dia para o próximo.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Confortável' })).toBeNull();
    expect(stored()).toMatchObject({ registers: { level: 0, comfortable: 1 } });
  });

  it('listens to the voice only if the person asks, and stops when asked', async () => {
    const microphone = fakeMicrophone();
    await renderApp(<TrackScreen track="tuning" />, {
      microphone: microphone.source,
      appVisibility: visibleApp,
    });
    await fireEvent.press(screen.getByRole('button', { name: /Treinar por/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
    expect(microphone.start).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Usar o microfone' }));
    await microphone.allow();
    expect(screen.getByText(/Microfone ligado/)).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Desligar o microfone' }));
    expect(microphone.stop()).toHaveBeenCalledTimes(1);
  });

  it('opens the settings when the microphone is blocked', async () => {
    const microphone = fakeMicrophone();
    await renderApp(<TrackScreen track="tuning" />, {
      microphone: microphone.source,
      appVisibility: visibleApp,
    });
    await fireEvent.press(screen.getByRole('button', { name: /Treinar por/ }));
    await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Usar o microfone' }));
    await microphone.refuse('blocked');

    await fireEvent.press(screen.getByRole('button', { name: 'Abrir configurações' }));

    expect(microphone.openSettings).toHaveBeenCalledTimes(1);
  });

  it('eases the next training when it bothered the voice', async () => {
    items.set(
      KEY,
      JSON.stringify({ progress: { range: { level: 2, comfortable: 1, countedOn: null } } }),
    );
    await show('range');
    await screen.findByRole('button', { name: 'Nível 3' });
    await fireEvent.press(screen.getByRole('button', { name: 'Treinar por 6 min' }));
    for (let step = 0; step < 4; step += 1) {
      await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
    }

    await fireEvent.press(screen.getByRole('button', { name: 'Incomodou' }));

    expect(screen.getByText(/Descanse a voz hoje/)).toBeTruthy();
    expect(stored()).toMatchObject({ range: { level: 1, comfortable: 0 } });
  });
});
