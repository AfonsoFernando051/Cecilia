import { ApiError } from '@missa/api-client';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderRealApp } from '../../test/render-real-app';
import { AccountScreen } from './account-screen';

describe('AccountScreen', () => {
  it('shows the real account and what is not connected yet', async () => {
    await renderRealApp(<AccountScreen />);

    expect(await screen.findByText('Pessoa Real')).toBeTruthy();
    expect(screen.getByText('real@exemplo.invalid')).toBeTruthy();
    expect(screen.getByText(/ainda não estão ligados à API/)).toBeTruthy();
  });

  it('signs out', async () => {
    const { session } = await renderRealApp(<AccountScreen />);
    await screen.findByText('Pessoa Real');

    await fireEvent.press(screen.getByRole('button', { name: 'Sair da conta' }));

    await waitFor(() => expect(session.signOut).toHaveBeenCalled());
  });

  it('explains a sign out that failed', async () => {
    await renderRealApp(<AccountScreen />, {
      signOut: async () => {
        throw new ApiError('server');
      },
    });
    await screen.findByText('Pessoa Real');

    await fireEvent.press(screen.getByRole('button', { name: 'Sair da conta' }));

    expect(await screen.findByText(/Não foi possível sair/)).toBeTruthy();
  });
});
