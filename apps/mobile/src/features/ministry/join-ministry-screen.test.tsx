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

/** Digita o código e abre o convite. */
async function see(code: string) {
  await fireEvent.changeText(screen.getByLabelText('Código do convite'), code);
  await fireEvent.press(screen.getByRole('button', { name: 'Ver convite' }));
}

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

  it('shows the ministry of the code and joins only when the person confirms (BR49)', async () => {
    const { mock } = await newUser();

    await see('invitation-pending');
    expect(await screen.findByText(/convite para entrar em Ministério de Música/)).toBeTruthy();
    expect(await mock.client.ministries.listMine()).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no ministério' }));

    await waitFor(() => expect(router.back).toHaveBeenCalled());
    expect((await mock.client.ministries.listMine()).map((m) => m.ministry.kind)).toEqual([
      'group',
      'personal',
    ]);
  });

  it('goes back to the code when the person says not now', async () => {
    const { mock } = await newUser();
    await see('invitation-pending');

    await fireEvent.press(await screen.findByRole('button', { name: 'Agora não' }));

    expect(await screen.findByLabelText('Código do convite')).toBeTruthy();
    expect(router.back).not.toHaveBeenCalled();
    expect(await mock.client.ministries.listMine()).toHaveLength(1);
  });

  it('opens the ministry tab when the join screen has no previous route', async () => {
    router.canGoBack.mockReturnValueOnce(false);
    await newUser();

    await see('invitation-pending');
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar no ministério' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/ministry'));
    expect(router.back).not.toHaveBeenCalled();
  });

  it('explains an expired invitation', async () => {
    await newUser();

    await see('invitation-expired');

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
