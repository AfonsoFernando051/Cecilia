import { themes } from '@missa/design-tokens';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { renderApp } from '../../test/render-app';
import { PaletteChoice } from './palette-choice';
import { PALETTE_STORAGE_KEY, paletteScript } from './palette-script';

const chosen = () => document.documentElement.dataset.palette;
/** O que o `<head>` executa antes da primeira pintura. */
const loadPage = () => new Function(paletteScript)();
const option = (name: string) => screen.getByRole('radio', { name });

afterEach(() => {
  delete document.documentElement.dataset.palette;
  vi.restoreAllMocks();
});

describe('PaletteChoice', () => {
  it('offers every palette with the recommended one selected at first', async () => {
    await renderApp(<PaletteChoice />);

    expect(screen.getByRole('group', { name: 'Cores' })).toBeTruthy();
    expect(screen.getAllByRole('radio')).toHaveLength(4);
    expect(option('Laranja quente')).toHaveProperty('checked', true);
  });

  it('applies the chosen palette to the page and remembers it', async () => {
    const user = userEvent.setup();
    await renderApp(<PaletteChoice />);

    await user.click(option('Azul-petróleo'));

    expect(option('Azul-petróleo')).toHaveProperty('checked', true);
    expect(chosen()).toBe('teal');
    expect(window.localStorage.getItem(PALETTE_STORAGE_KEY)).toBe('teal');
  });

  it('shows each palette in a calendar page, with its colors in light and in dark', async () => {
    await renderApp(<PaletteChoice />);

    const sample = option('Verde vivo').parentElement?.querySelector<HTMLElement>('[data-sample]');

    expect(sample?.textContent).toBe('dez25');
    const color = (name: string) => sample?.style.getPropertyValue(name);
    expect(color('--sample-light')).toBe(themes.green.light.primary);
    expect(color('--sample-light-text')).toBe(themes.green.light.primaryForeground);
    expect(color('--sample-dark')).toBe(themes.green.dark.primary);
    expect(color('--sample-dark-text')).toBe(themes.green.dark.primaryForeground);
  });

  it('still applies the palette when the browser refuses to store it', async () => {
    const user = userEvent.setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    await renderApp(<PaletteChoice />);

    await user.click(option('Verde vivo'));

    expect(chosen()).toBe('green');
    expect(option('Verde vivo')).toHaveProperty('checked', true);
  });
});

describe('paletteScript', () => {
  it('restores the remembered palette before the first paint', () => {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, 'green');

    loadPage();

    expect(chosen()).toBe('green');
  });

  it('ignores an unknown stored value', () => {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, 'purple');

    loadPage();

    expect(chosen()).toBeUndefined();
  });

  it('does not break the page when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    expect(loadPage).not.toThrow();
  });
});
