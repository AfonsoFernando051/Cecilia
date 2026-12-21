import { pseudoMessages, ptBR, textsOutsideTheCatalog } from '@missa/i18n';
import type { MetronomePlayer } from '@missa/app-core';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { setLocation } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { screenTexts } from '../../test/screen-texts';
import { MetronomePlayerProvider } from './metronome-player';
import { MetronomeScreen } from './metronome-screen';

async function open(options: { messages?: typeof ptBR } = {}) {
  const stop = vi.fn();
  const start = vi.fn<MetronomePlayer['start']>(() => ({ position: () => 0, stop }));
  await renderApp(
    <MetronomePlayerProvider player={{ start }}>
      <MetronomeScreen />
    </MetronomePlayerProvider>,
    options,
  );
  return { start, stop, user: userEvent.setup() };
}
/** Os números e os sinais, que não são texto do catálogo. */
const DATA = ['80', '−10', '−1', '+1', '+10', '2', '3', '4', '6'];
const press = (name: string) => screen.getByRole('button', { name });

describe('MetronomeScreen', () => {
  it('starts and stops with a touch', async () => {
    const { start, stop, user } = await open();
    expect(screen.getByRole('heading', { level: 1, name: 'Metrônomo' })).toBeTruthy();
    expect(start).not.toHaveBeenCalled();

    await user.click(press('Começar'));
    expect(start).toHaveBeenCalledWith({ bpm: 80, beats: 4 });
    await user.click(press('Parar'));
    expect(stop).toHaveBeenCalledTimes(1);
    expect(press('Começar')).toBeTruthy();
  });

  it('chooses the tempo in small and large steps, up to the limits', async () => {
    const { user } = await open();
    await user.click(press('Aumentar 10'));
    await user.click(press('Diminuir 1'));
    expect(screen.getByRole('status').textContent).toContain('89 batidas por minuto');

    for (let times = 0; times < 5; times += 1) await user.click(press('Diminuir 10'));
    expect(screen.getByRole('status').textContent).toContain('40 batidas por minuto');
  });

  it('chooses the beats of the bar, with or without an accent', async () => {
    const { start, user } = await open();
    expect(screen.getAllByRole('radio')).toHaveLength(5);
    await user.click(screen.getByRole('radio', { name: '3' }));
    await user.click(press('Começar'));
    expect(start).toHaveBeenCalledWith({ bpm: 80, beats: 3 });
    expect(screen.getByRole('radio', { name: 'Sem acento' })).toBeTruthy();
  });

  it('goes back to where it was opened', async () => {
    setLocation('/metronome', 'back=%2Foffline');
    await open();
    expect(screen.getByRole('link', { name: 'Voltar' }).getAttribute('href')).toBe('/offline');
  });

  it('takes every text from the catalog', async () => {
    await open({ messages: pseudoMessages(ptBR) });
    expect(textsOutsideTheCatalog(screenTexts(), DATA)).toEqual([]);
  });
});
