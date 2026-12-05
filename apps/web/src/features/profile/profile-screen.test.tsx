import { MOCK_IDS } from '@missa/api-client/mock';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { ProfileScreen } from './profile-screen';

describe('ProfileScreen', () => {
  it('shows the account and links to the other sections', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByText('ana@exemplo.invalid')).toBeTruthy();
    for (const name of ['Calendário', 'Downloads', 'Planos']) {
      expect(screen.getByRole('link', { name })).toBeTruthy();
    }
  });

  it('changes the reading preference for chords', async () => {
    const user = userEvent.setup();
    await renderApp(<ProfileScreen />);
    const checkbox = await screen.findByRole('checkbox', {
      name: 'Mostrar acordes no modo músico',
    });

    await user.click(checkbox);

    expect(checkbox).toHaveProperty('checked', false);
  });

  it('offers the theme choice', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByLabelText('Tema do aplicativo')).toBeTruthy();
  });

  it('links moderators to the moderation area', async () => {
    await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.carla });

    const link = await screen.findByRole('link', { name: 'Moderação' });
    expect(link.getAttribute('href')).toBe('/moderation');
  });

  it('signs out', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<ProfileScreen />);

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
    await expect(mock.client.session.me()).resolves.toBeNull();
  });

  it('says account deletion is not available yet', async () => {
    await renderApp(<ProfileScreen />);

    expect(await screen.findByText(/exclusão de conta ainda não está disponível/i)).toBeTruthy();
  });
});
