import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { writeWarmupSettings } from '../../providers/warmup-storage';
import { renderApp } from '../../test/render-app';
import { WarmupScreen } from './warmup-screen';

describe('WarmupScreen', () => {
  beforeEach(() => localStorage.clear());

  it('offers the routines with how long each one takes', async () => {
    await renderApp(<WarmupScreen />);

    expect(screen.getByRole('heading', { level: 1, name: 'Treino vocal' })).toBeTruthy();
    const routines = screen.getByRole('list', { name: 'Aquecer e descansar' });
    const before = within(routines).getByRole('link', { name: /Antes do evento/ });
    expect(before.getAttribute('href')).toBe('/vocal/before-event');
    expect(before.textContent).toContain('8 min');
    expect(within(routines).getByRole('link', { name: /Rápido/ }).textContent).toContain('3 min');
    expect(within(routines).getByRole('link', { name: /Desaquecer/ }).textContent).toContain(
      '3 min',
    );
    expect(within(routines).getByRole('link', { name: /Completo/ }).textContent).toContain(
      '15 min',
    );
  });

  it('offers the tracks to develop the voice, with the level the person is at', async () => {
    writeWarmupSettings({ progress: { tuning: { level: 1, comfortable: 0, countedOn: null } } });
    await renderApp(<WarmupScreen />);

    const tracks = screen.getByRole('list', { name: 'Evoluir a voz' });
    expect(within(tracks).getAllByRole('link')).toHaveLength(6);
    const tuning = within(tracks).getByRole('link', { name: /Afinação/ });
    expect(tuning.getAttribute('href')).toBe('/vocal/tuning');
    expect(tuning.textContent).toContain('Nível 2 de 3');
    expect(within(tracks).getByRole('link', { name: /Extensão/ }).textContent).toContain(
      'Nível 1 de 5',
    );
  });

  it('offers each exercise on its own, for a free moment', async () => {
    await renderApp(<WarmupScreen />);

    const exercises = screen.getByRole('list', { name: 'Exercícios livres' });
    expect(within(exercises).getAllByRole('link')).toHaveLength(6);
    expect(
      within(exercises)
        .getByRole('link', { name: /Sirene/ })
        .getAttribute('href'),
    ).toBe('/vocal/siren');
  });

  it('turns off the suggestion before the events, in this browser', async () => {
    const user = userEvent.setup();
    await renderApp(<WarmupScreen />);
    const toggle = screen.getByRole('switch', { name: 'Sugerir antes dos eventos' });
    expect(toggle).toHaveProperty('checked', true);

    await user.click(toggle);

    expect(toggle).toHaveProperty('checked', false);
    expect(JSON.parse(localStorage.getItem('@app:warmup:v1') ?? '{}')).toMatchObject({
      suggest: false,
    });
  });
});
