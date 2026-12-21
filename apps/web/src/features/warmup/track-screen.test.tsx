import type { NotePlayer } from '@missa/app-core';
import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readWarmupSettings, writeWarmupSettings } from '../../providers/warmup-storage';
import { fakeMicrophone, visibleTab } from '../../test/fake-microphone';
import { renderApp } from '../../test/render-app';
import { NotePlayerProvider } from './note-player';
import { TrackScreen } from './track-screen';

const show = (
  track: Parameters<typeof TrackScreen>[0]['track'],
  play = vi.fn(() => () => undefined),
) =>
  renderApp(
    <NotePlayerProvider player={{ play } satisfies NotePlayer}>
      <TrackScreen track={track} />
    </NotePlayerProvider>,
  );

const skipAll = async (user: ReturnType<typeof userEvent.setup>, steps: number) => {
  for (let step = 0; step < steps; step += 1) {
    await user.click(screen.getByRole('button', { name: 'Pular' }));
  }
};

const showListening = async (track: Parameters<typeof TrackScreen>[0]['track']) => {
  const microphone = fakeMicrophone();
  await renderApp(<TrackScreen track={track} />, {
    microphone: microphone.source,
    appVisibility: visibleTab,
  });
  return microphone;
};

describe('TrackScreen', () => {
  beforeEach(() => {
    localStorage.clear();
    writeWarmupSettings({ progress: {} });
  });
  afterEach(() => vi.useRealTimers());

  it('says what the track trains, its level and its exercises before starting', async () => {
    await show('vibrato');

    expect(screen.getByRole('heading', { level: 1, name: 'Vibrato' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Nível 1' })).toHaveProperty('checked', true);
    expect(screen.getByText('0 de 3 treinos confortáveis neste nível')).toBeTruthy();
    const exercises = screen.getByRole('list', { name: 'Exercícios deste nível' });
    expect(within(exercises).getAllByRole('link')).toHaveLength(3);
    expect(
      within(exercises)
        .getByRole('link', { name: /Onda lenta/ })
        .getAttribute('href'),
    ).toBe('/vocal/slow-wave');
  });

  it('lets the person choose another level and remembers it', async () => {
    const user = userEvent.setup();
    await show('vibrato');

    await user.click(screen.getByRole('radio', { name: 'Nível 2' }));

    expect(screen.getByRole('link', { name: /Onda que acelera/ })).toBeTruthy();
    expect(readWarmupSettings().progress.vibrato?.level).toBe(1);
  });

  it('opens the next levels of the range only by practicing', async () => {
    await show('range');

    expect(screen.getAllByRole('radio')).toHaveLength(1);
    expect(screen.getByText('Os próximos níveis abrem com treinos confortáveis.')).toBeTruthy();
  });

  it('does not promise more levels at the last one', async () => {
    writeWarmupSettings({ progress: { range: { level: 4, comfortable: 0, countedOn: null } } });
    await show('range');

    expect(screen.getAllByRole('radio')).toHaveLength(5);
    expect(screen.queryByText(/próximos níveis/)).toBeNull();
  });

  it('trains the level and asks how the voice is, once', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    writeWarmupSettings({
      progress: { registers: { level: 0, comfortable: 2, countedOn: '2026-11-01' } },
    });
    await show('registers');
    await user.click(screen.getByRole('button', { name: 'Treinar por 4 min' }));
    expect(screen.getByText('Passagem · Nível 1 de 3')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Começar' }));
    for (let second = 0; second < 240; second += 1) act(() => vi.advanceTimersByTime(1_000));

    expect(screen.getByRole('heading', { level: 1, name: 'Treino feito' })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Confortável' }));

    expect(screen.getByRole('status').textContent).toBe('Você passou de nível.');
    expect(screen.queryByRole('button', { name: 'Confortável' })).toBeNull();
    expect(readWarmupSettings().progress.registers).toMatchObject({ level: 1, comfortable: 0 });
  });

  it('listens to the voice only if the person asks, and stops when asked', async () => {
    const user = userEvent.setup();
    const microphone = await showListening('tuning');
    await user.click(screen.getByRole('button', { name: /Treinar por/ }));
    await user.click(screen.getByRole('button', { name: 'Pular' }));
    expect(screen.getByText(/nunca é gravado nem enviado/)).toBeTruthy();
    expect(microphone.start).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Usar o microfone' }));
    expect(screen.getByText('Abrindo o microfone…')).toBeTruthy();
    await microphone.allow();
    expect(screen.getByText(/Microfone ligado/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Desligar o microfone' }));
    expect(microphone.stop()).toHaveBeenCalledTimes(1);
  });

  it('explains a refused microphone and keeps the exercise going', async () => {
    const user = userEvent.setup();
    const microphone = await showListening('tuning');
    await user.click(screen.getByRole('button', { name: /Treinar por/ }));
    await user.click(screen.getByRole('button', { name: 'Pular' }));
    await user.click(screen.getByRole('button', { name: 'Usar o microfone' }));

    await microphone.refuse('denied');

    expect(screen.getByRole('alert').textContent).toMatch(/O exercício funciona sem ele/);
    expect(screen.getByRole('button', { name: 'Começar' })).toHaveProperty('disabled', false);
    await user.click(screen.getByRole('button', { name: 'Permitir microfone' }));
    expect(microphone.start).toHaveBeenCalledTimes(2);
  });

  it('eases the next training when it bothered the voice', async () => {
    const user = userEvent.setup();
    writeWarmupSettings({
      progress: { range: { level: 2, comfortable: 1, countedOn: null } },
    });
    await show('range');
    await user.click(screen.getByRole('button', { name: 'Treinar por 6 min' }));
    await skipAll(user, 4);

    await user.click(screen.getByRole('button', { name: 'Incomodou' }));

    expect(screen.getByRole('status').textContent).toMatch(/Descanse a voz hoje/);
    expect(readWarmupSettings().progress.range?.level).toBe(1);
    expect(screen.getByRole('link', { name: 'Voltar às trilhas' }).getAttribute('href')).toBe(
      '/vocal',
    );
  });
});
