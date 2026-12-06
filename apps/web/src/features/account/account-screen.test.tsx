import { ApiError } from '@missa/api-client';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderRealApp } from '../../test/render-real-app';
import { AccountScreen } from './account-screen';

describe('AccountScreen', () => {
  it('shows the real account and what is not connected yet', async () => {
    renderRealApp(<AccountScreen />);

    expect(await screen.findByText('Pessoa Real')).toBeTruthy();
    expect(screen.getByText('real@exemplo.invalid')).toBeTruthy();
    expect(screen.getByText(/ainda não estão ligados à API/)).toBeTruthy();
  });

  it('signs out and goes to the sign-in screen', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<AccountScreen />);

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/sign-in'));
    expect(session.signOut).toHaveBeenCalled();
  });

  it('explains a sign out that failed and stays', async () => {
    const user = userEvent.setup();
    renderRealApp(<AccountScreen />, {
      signOut: async () => {
        throw new ApiError('network');
      },
    });

    await user.click(await screen.findByRole('button', { name: 'Sair da conta' }));

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível sair.');
    expect(router.replace).not.toHaveBeenCalled();
  });
});
