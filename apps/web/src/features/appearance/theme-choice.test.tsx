import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { ThemeChoice } from './theme-choice';

const option = (name: string) => screen.getByRole('radio', { name });
const page = () => document.documentElement;

afterEach(() => {
  window.localStorage.removeItem('theme');
  page().classList.remove('light', 'dark');
});

describe('ThemeChoice', () => {
  it('follows the device until the person chooses', async () => {
    await renderApp(<ThemeChoice />);

    expect(screen.getByRole('group', { name: 'Tema' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(3);
    expect(option('Do sistema')).toHaveProperty('checked', true);
  });

  it('applies light or dark to the page and remembers it', async () => {
    const user = userEvent.setup();
    await renderApp(<ThemeChoice />);

    await user.click(option('Escuro'));

    expect(option('Escuro')).toHaveProperty('checked', true);
    expect(page().classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem('theme')).toBe('dark');

    await user.click(option('Claro'));

    expect(page().classList.contains('light')).toBe(true);
    expect(page().classList.contains('dark')).toBe(false);
  });

  it('opens with the remembered choice', async () => {
    window.localStorage.setItem('theme', 'dark');

    await renderApp(<ThemeChoice />);

    await waitFor(() => expect(option('Escuro')).toHaveProperty('checked', true));
  });

  it('draws light and dark with the real colors of each, whatever the page uses', async () => {
    await renderApp(<ThemeChoice />);
    const previews = (name: string) =>
      [...(option(name).parentElement?.querySelectorAll('[data-preview]') ?? [])].map(
        (preview) => preview.className.match(/\b(light|dark)\b/)?.[0],
      );

    expect(previews('Do sistema')).toEqual(['light', 'dark']);
    expect(previews('Claro')).toEqual(['light']);
    expect(previews('Escuro')).toEqual(['dark']);
  });
});
