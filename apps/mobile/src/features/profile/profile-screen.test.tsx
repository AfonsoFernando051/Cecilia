import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { ProfileScreen } from './profile-screen';

describe('ProfileScreen', () => {
  it('shows the account and opens the other sections', async () => {
    await renderApp(<ProfileScreen />);
    expect(await screen.findByText('ana@exemplo.invalid')).toBeTruthy();

    await fireEvent.press(screen.getByRole('button', { name: 'Planos' }));

    expect(router.push).toHaveBeenCalledWith('/plans');
  });

  it('simulates offline mode and switches the demo account', async () => {
    const { mock } = await renderApp(<ProfileScreen />);
    await screen.findByText('ana@exemplo.invalid');

    await fireEvent(screen.getByLabelText('Simular sem conexão'), 'valueChange', true);
    expect(mock.controls.get().offline).toBe(true);
    await fireEvent(screen.getByLabelText('Simular sem conexão'), 'valueChange', false);
    await fireEvent.press(screen.getByLabelText('Conta em uso: Ana Ribeiro'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Bruno Lima' }));

    await waitFor(async () =>
      expect((await mock.client.session.me())?.id).toBe(MOCK_IDS.users.bruno),
    );
    expect(await screen.findByText('bruno@exemplo.invalid')).toBeTruthy();
  });

  it('opens the moderation area only for moderators', async () => {
    await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.carla });

    await fireEvent.press(await screen.findByRole('button', { name: 'Moderação' }));

    expect(router.push).toHaveBeenCalledWith('/moderation');
  });

  it('hides moderation from other people', async () => {
    await renderApp(<ProfileScreen />);
    await screen.findByText('ana@exemplo.invalid');

    expect(screen.queryByRole('button', { name: 'Moderação' })).toBeNull();
  });

  it('signs out', async () => {
    const { mock } = await renderApp(<ProfileScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Sair da conta' }));

    await waitFor(async () => expect(await mock.client.session.me()).toBeNull());
  });
});
