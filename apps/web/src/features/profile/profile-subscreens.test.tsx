import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { AppearanceScreen, NotificationsScreen } from './profile-subscreens';

describe('NotificationsScreen', () => {
  it('puts this device and the choices of the account on the same screen', async () => {
    await renderApp(<NotificationsScreen />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Notificações' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'Avisos neste navegador' })).toBeTruthy();
    expect(
      await screen.findByRole('switch', { name: 'Lembrar de publicar o repertório' }),
    ).toBeTruthy();
  });
});

describe('AppearanceScreen', () => {
  it('chooses the theme and the colors of this device', async () => {
    await renderApp(<AppearanceScreen />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Aparência' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Tema' })).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Cores' })).toBeTruthy();
    // As escolhas de leitura ficam no modo músico, onde são usadas.
    expect(screen.queryByText(/modo músico/i)).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  });
});
