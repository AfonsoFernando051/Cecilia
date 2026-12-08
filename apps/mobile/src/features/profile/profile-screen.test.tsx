import { MOCK_IDS } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { router } from '../../test/router-mock';
import { renderApp } from '../../test/render-app';
import { ProfileScreen } from './profile-screen';

describe('ProfileScreen', () => {
  afterEach(() => jest.restoreAllMocks());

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

  it('changes the colors and the light or dark mode and remembers both on the device', async () => {
    const first = await renderApp(<ProfileScreen />);
    await fireEvent.press(screen.getByLabelText('Cores: Laranja quente'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Verde vivo' }));
    await fireEvent.press(screen.getByLabelText('Tema do aplicativo: Do sistema'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Escuro' }));
    await first.unmount();

    await renderApp(<ProfileScreen />);

    expect(await screen.findByLabelText('Cores: Verde vivo')).toBeTruthy();
    expect(screen.getByLabelText('Tema do aplicativo: Escuro')).toBeTruthy();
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

  const askForDeletion = async () => {
    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir minha conta' }));
    await fireEvent.changeText(screen.getByLabelText('Sua senha'), 'senha-qualquer');
    await fireEvent.press(screen.getByRole('button', { name: 'Confirmar exclusão' }));
  };

  it('deletes the account after saying what happens, and tells how to undo it', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const { mock } = await renderApp(<ProfileScreen />, { userId: MOCK_IDS.users.bruno });
    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir minha conta' }));
    expect(screen.getByText(/dados pessoais são apagados depois de 15 dias/)).toBeTruthy();
    expect(screen.getByText(/a exclusão é simulada/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));

    await askForDeletion();

    await waitFor(async () => expect(await mock.client.session.me()).toBeNull());
    expect(alert).toHaveBeenCalledWith(
      'Pedido de exclusão registrado',
      expect.stringMatching(/entre de novo em até 15 dias/i),
    );
  });

  it('says why the only administrator cannot be deleted, and keeps the session', async () => {
    const alert = jest.spyOn(Alert, 'alert');
    const { mock } = await renderApp(<ProfileScreen />);

    await askForDeletion();

    expect(await screen.findByText(/única pessoa que administra/)).toBeTruthy();
    expect(await mock.client.session.me()).not.toBeNull();
    expect(alert).not.toHaveBeenCalled();
  });

  it('shows the password typed to confirm the deletion, on request', async () => {
    await renderApp(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir minha conta' }));

    await fireEvent.press(screen.getByRole('button', { name: 'Mostrar: Sua senha' }));

    expect(screen.getByLabelText('Sua senha').props.secureTextEntry).toBe(false);
  });

  it('forgets the password typed when the person gives up', async () => {
    await renderApp(<ProfileScreen />);
    await fireEvent.press(await screen.findByRole('button', { name: 'Excluir minha conta' }));
    await fireEvent.changeText(screen.getByLabelText('Sua senha'), 'senha-qualquer');

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir minha conta' }));

    expect(screen.getByLabelText('Sua senha').props.value).toBe('');
  });

  it('signs out', async () => {
    const { mock } = await renderApp(<ProfileScreen />);

    await fireEvent.press(await screen.findByRole('button', { name: 'Sair da conta' }));

    await waitFor(async () => expect(await mock.client.session.me()).toBeNull());
  });
});
