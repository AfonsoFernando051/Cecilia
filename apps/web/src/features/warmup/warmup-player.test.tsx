import type { NotePlayer } from '@missa/app-core';
import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { NotePlayerProvider } from './note-player';
import { WarmupPlayer } from './warmup-player';

const fakePlayer = () => {
  const play = vi.fn<NotePlayer['play']>(() => () => undefined);
  return { player: { play }, play };
};

const show = (
  id: Parameters<typeof WarmupPlayer>[0]['id'],
  player: NotePlayer = fakePlayer().player,
) =>
  renderApp(
    <NotePlayerProvider player={player}>
      <WarmupPlayer id={id} />
    </NotePlayerProvider>,
  );

describe('WarmupPlayer', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.useRealTimers());

  it('starts the routine at the first step, breathing, with its time', async () => {
    await show('before-event');

    expect(screen.getByText('Passo 1 de 6')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Respiração' })).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toBe('1:00');
    expect(screen.getByText('Este exercício não usa a voz.')).toBeTruthy();
  });

  it('waits for the person to start, naming the routine', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await show('quick');

    act(() => vi.advanceTimersByTime(10_000));

    expect(screen.getByRole('timer').textContent).toBe('0:45');
    expect(screen.getByRole('button', { name: 'Começar' })).toBeTruthy();
    expect(screen.getByText('Rápido')).toBeTruthy();
  });

  it('counts the time down and goes to the next step by itself', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await show('quick');
    await user.click(screen.getByRole('button', { name: 'Começar' }));

    act(() => vi.advanceTimersByTime(45_000));

    expect(screen.getByText('Passo 2 de 4')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'Vibração de lábios' })).toBeTruthy();
  });

  it('plays the notes of the exercise from the start of the chosen voice', async () => {
    const user = userEvent.setup();
    const { player, play } = fakePlayer();
    await show('scales', player);

    await user.click(screen.getByRole('radio', { name: 'Grave' }));
    await user.click(screen.getByRole('button', { name: 'Ouvir as notas' }));

    expect(play).toHaveBeenCalledWith([48, 50, 52, 53, 55, 53, 52, 50, 48], expect.any(Number));
    expect(screen.getByText('Começa em Dó 3')).toBeTruthy();
  });

  it('pauses and resumes the time', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await show('siren');
    await user.click(screen.getByRole('button', { name: 'Começar' }));

    await user.click(screen.getByRole('button', { name: 'Pausar' }));
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole('timer').textContent).toBe('1:00');

    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    act(() => vi.advanceTimersByTime(10_000));
    expect(screen.getByRole('timer').textContent).toBe('0:50');
  });

  it('silences the reference notes when the person pauses', async () => {
    const user = userEvent.setup();
    const stop = vi.fn();
    await show('scales', { play: () => stop });
    await user.click(screen.getByRole('button', { name: 'Começar' }));
    await user.click(screen.getByRole('button', { name: 'Ouvir as notas' }));

    await user.click(screen.getByRole('button', { name: 'Pausar' }));

    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('keeps the screen on only while the time runs', async () => {
    const release = vi.fn(() => Promise.resolve());
    const request = vi.fn(() => Promise.resolve({ release }));
    vi.stubGlobal('navigator', Object.assign(Object.create(navigator), { wakeLock: { request } }));
    const user = userEvent.setup();
    await show('scales');
    expect(request).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Começar' }));
    expect(request).toHaveBeenCalledWith('screen');

    await user.click(screen.getByRole('button', { name: 'Pausar' }));
    expect(release).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('says the voice is warm at the end, with how long it took', async () => {
    const user = userEvent.setup();
    await show('quick');

    for (let step = 0; step < 4; step += 1) {
      await user.click(screen.getByRole('button', { name: 'Pular' }));
    }

    expect(screen.getByRole('heading', { level: 1, name: 'Voz aquecida' })).toBeTruthy();
    expect(screen.getByText('3 min · 4 exercícios')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Mais exercícios' }).getAttribute('href')).toBe(
      '/vocal',
    );
  });
});
