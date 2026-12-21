import type { MetronomePlayer } from '@missa/app-core';
import { fireEvent, screen } from '@testing-library/react-native';
import { useKeepAwake } from 'expo-keep-awake';
import { renderApp } from '../../test/render-app';
import { MetronomePlayerProvider } from './metronome-player';
import { MetronomeScreen } from './metronome-screen';

async function open() {
  const stop = jest.fn();
  const start = jest.fn<ReturnType<MetronomePlayer['start']>, Parameters<MetronomePlayer['start']>>(
    () => ({ position: () => 0, stop }),
  );
  const onBack = jest.fn();
  await renderApp(
    <MetronomePlayerProvider player={{ start }}>
      <MetronomeScreen onBack={onBack} />
    </MetronomePlayerProvider>,
  );
  return { start, stop, onBack };
}
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));

describe('MetronomeScreen', () => {
  it('starts and stops with a touch, with the screen on only while it sounds', async () => {
    const { start, stop } = await open();
    expect(screen.getByRole('header', { name: 'Metrônomo' })).toBeTruthy();
    expect(useKeepAwake).not.toHaveBeenCalled();

    await press('Começar');
    expect(start).toHaveBeenCalledWith({ bpm: 80, beats: 4 });
    expect(useKeepAwake).toHaveBeenCalled();
    await press('Parar');
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('chooses the tempo in small and large steps, and the beats of the bar', async () => {
    const { start } = await open();
    await press('Aumentar 10');
    await press('Diminuir 1');
    expect(screen.getByLabelText('89 batidas por minuto')).toBeTruthy();
    await press('3');
    await press('Começar');
    expect(start).toHaveBeenCalledWith({ bpm: 89, beats: 3 });
  });

  it('stays inside the limits', async () => {
    await open();
    for (let times = 0; times < 5; times += 1) await press('Diminuir 10');
    expect(screen.getByLabelText('40 batidas por minuto')).toBeTruthy();
  });

  it('goes back to where it was opened', async () => {
    const { onBack } = await open();
    await press('Voltar');
    expect(onBack).toHaveBeenCalled();
  });
});
