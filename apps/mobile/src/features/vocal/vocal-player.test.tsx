import type { NotePlayer } from '@missa/app-core';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { renderApp } from '../../test/render-app';
import { NotePlayerProvider } from './note-player';
import { VocalPlayer } from './vocal-player';

const fakePlayer = () => {
  const play = jest.fn<() => void, Parameters<NotePlayer['play']>>(() => () => undefined);
  return { player: { play }, play };
};

const show = (
  id: Parameters<typeof VocalPlayer>[0]['id'],
  player: NotePlayer = fakePlayer().player,
) =>
  renderApp(
    <NotePlayerProvider player={player}>
      <VocalPlayer id={id} />
    </NotePlayerProvider>,
  );

const timer = () => screen.getByTestId('vocal-timer');

describe('VocalPlayer', () => {
  afterEach(() => jest.useRealTimers());

  it('starts the routine at the first step, breathing, with its time', async () => {
    await show('before-event');

    expect(screen.getByText('Passo 1 de 6')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Respiração' })).toBeTruthy();
    expect(timer().props.children).toBe('1:00');
    expect(screen.getByText('Este exercício não usa a voz.')).toBeTruthy();
  });

  it('waits for the person to start, naming the routine', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    await show('quick');

    await act(async () => jest.advanceTimersByTime(5_000));

    expect(timer().props.children).toBe('0:45');
    expect(screen.getByRole('button', { name: 'Começar' })).toBeTruthy();
    expect(screen.getByText('Rápido')).toBeTruthy();
  });

  it('counts the time down, pauses, and goes to the next step by itself', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    await show('quick');
    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));

    await act(async () => jest.advanceTimersByTime(5_000));
    expect(timer().props.children).toBe('0:40');

    await fireEvent.press(screen.getByRole('button', { name: 'Pausar' }));
    await act(async () => jest.advanceTimersByTime(10_000));
    expect(timer().props.children).toBe('0:40');

    await fireEvent.press(screen.getByRole('button', { name: 'Continuar' }));
    await act(async () => jest.advanceTimersByTime(40_000));
    expect(screen.getByText('Passo 2 de 4')).toBeTruthy();
    expect(screen.getByRole('header', { name: 'Vibração de lábios' })).toBeTruthy();
  });

  it('plays the notes of the exercise from the start of the chosen voice', async () => {
    const { player, play } = fakePlayer();
    await show('scales', player);

    await fireEvent.press(screen.getByRole('button', { name: 'Grave' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ouvir as notas' }));

    // O acorde do tom e depois o padrão, uma nota de cada vez.
    expect(play.mock.lastCall?.[0].map((tone) => tone.notes)).toEqual(
      [[48, 52, 55], 48, 50, 52, 53, 55, 53, 52, 50, 48].map((notes) => [notes].flat()),
    );
    expect(screen.getByText('Começa em Dó 3')).toBeTruthy();
  });

  it('guides by sound once it starts: listen, then sing, with the syllable and the note', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    const { player, play } = fakePlayer();
    await show('scales', player);
    expect(screen.getByText('Ouça o exemplo e cante quando ele se repetir.')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));
    await act(async () => jest.advanceTimersByTime(1_300));

    expect(play).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Ouça')).toBeTruthy();
    expect(screen.getByText('Sol 3')).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(6_600));
    expect(screen.getByText('Cante')).toBeTruthy();
    expect(screen.getByText('má, mé, mi, mó, mu')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Ouvir as notas' })).toBeDisabled();
  });

  it('plays at the tempo the person chose', async () => {
    const { player, play } = fakePlayer();
    await show('scales', player);

    await fireEvent.press(screen.getByRole('button', { name: 'Lento' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ouvir as notas' }));

    expect(play.mock.lastCall?.[0].at(-1)?.seconds).toBe(0.8);
  });

  it('silences the reference notes when the person pauses', async () => {
    const stop = jest.fn();
    await show('scales', { play: () => stop });
    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Pausar' }));

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('keeps the screen on only while the time runs', async () => {
    jest.mocked(useKeepAwake).mockClear();
    await show('scales');
    expect(useKeepAwake).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));

    expect(useKeepAwake).toHaveBeenCalled();
  });

  it('says the voice is warm at the end, with how long it took', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    await show('quick');
    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));

    await act(async () => jest.advanceTimersByTime(180_000));

    expect(screen.getByRole('header', { name: 'Voz aquecida' })).toBeTruthy();
    expect(screen.getByText('3 min · 4 exercícios')).toBeTruthy();
  });

  it('says the voice has rested after cooling down', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    await show('cool-down');
    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));

    await act(async () => jest.advanceTimersByTime(180_000));

    expect(screen.getByRole('header', { name: 'Voz descansada' })).toBeTruthy();
  });

  it('does not say the voice is warm when the routine was skipped', async () => {
    await show('quick');

    for (let step = 0; step < 4; step += 1) {
      await fireEvent.press(screen.getByRole('button', { name: 'Pular' }));
    }

    expect(screen.getByRole('header', { name: 'Você pulou a maior parte' })).toBeTruthy();
    expect(screen.getByText('Menos de 1 min · 0 exercícios')).toBeTruthy();
    expect(screen.queryByText('Voz aquecida')).toBeNull();
  });

  it('counts the breath with the person', async () => {
    jest.useFakeTimers({ doNotFake: ['setImmediate'] });
    await show('breathing');
    await fireEvent.press(screen.getByRole('button', { name: 'Começar' }));
    expect(screen.getByText('Inspire')).toBeTruthy();

    await act(async () => jest.advanceTimersByTime(4_000));
    expect(screen.getByText('Segure')).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(4_000));
    expect(screen.getByText('Solte em “sss”')).toBeTruthy();
  });
});
