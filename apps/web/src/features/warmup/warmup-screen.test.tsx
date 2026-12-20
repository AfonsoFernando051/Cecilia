import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { WarmupScreen } from './warmup-screen';

describe('WarmupScreen', () => {
  beforeEach(() => localStorage.clear());

  it('offers the routines with how long each one takes', async () => {
    await renderApp(<WarmupScreen />);

    expect(screen.getByRole('heading', { level: 1, name: 'Aquecimento vocal' })).toBeTruthy();
    const routines = screen.getByRole('list', { name: 'Rotinas' });
    const before = within(routines).getByRole('link', { name: /Antes do evento/ });
    expect(before.getAttribute('href')).toBe('/warmup/before-event');
    expect(before.textContent).toContain('8 min');
    expect(within(routines).getByRole('link', { name: /Rápido/ }).textContent).toContain('3 min');
    expect(within(routines).getByRole('link', { name: /Completo/ }).textContent).toContain(
      '15 min',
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
    ).toBe('/warmup/siren');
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
