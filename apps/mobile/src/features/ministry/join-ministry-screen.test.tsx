import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { router } from '../../test/router-mock';
import { JoinMinistryScreen } from './join-ministry-screen';

const newUser = () =>
  renderApp(<JoinMinistryScreen />, {
    userId: null,
    setup: ({ client }) =>
      client.session.signUp({
        displayName: 'Nova',
        email: 'nova@exemplo.invalid',
        password: '12345678',
      }),
  });

describe('JoinMinistryScreen', () => {
  it('creates a ministry without asking for a community', async () => {
    const { mock } = await newUser();
    expect(screen.queryByLabelText('Comunidade')).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Nome do ministério'), 'Ministério Novo');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar ministério' }));

    await waitFor(async () =>
      expect((await mock.client.ministries.listMine()).map((m) => m.ministry.name)).toEqual([
        'Ministério Novo',
        'Meu espaço',
      ]),
    );
  });

  it('joins with an invitation code', async () => {
    const { mock } = await newUser();

    await fireEvent.changeText(screen.getByLabelText('Código do convite'), 'invitation-pending');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no ministério' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect((await mock.client.ministries.listMine()).map((m) => m.ministry.kind)).toEqual([
      'group',
      'personal',
    ]);
  });

  it('opens the ministry tab when the join screen has no previous route', async () => {
    router.canGoBack.mockReturnValueOnce(false);
    await newUser();

    await fireEvent.changeText(screen.getByLabelText('Código do convite'), 'invitation-pending');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no ministério' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/ministry'));
    expect(router.back).not.toHaveBeenCalled();
  });

  it('explains an expired invitation', async () => {
    await newUser();

    await fireEvent.changeText(screen.getByLabelText('Código do convite'), 'invitation-expired');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no ministério' }));

    expect(await screen.findByText(/expirou, foi revogado ou já foi usado/)).toBeTruthy();
  });
});

describe('JoinMinistryScreen for an existing member', () => {
  it('adds another ministry and goes back', async () => {
    const { mock } = await renderApp(<JoinMinistryScreen />);

    await fireEvent.changeText(screen.getByLabelText('Nome do ministério'), 'Terceiro');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar ministério' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    // Os dois que já tinha, o novo e o espaço pessoal.
    expect(await mock.client.ministries.listMine()).toHaveLength(4);
    expect(screen.queryByRole('button', { name: 'Sair da conta' })).toBeNull();
  });
});
