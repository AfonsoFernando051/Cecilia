import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { UsersScreen } from './users-screen';

const { users } = MOCK_IDS;
const asAdmin = { userId: users.carla };

const press = async (name: string) => fireEvent.press(await screen.findByRole('button', { name }));

const rolesOf = async (mock: MockApiClient, userId: string) => {
  await mock.controls.signInAs(userId);
  const found = await mock.client.session.me();
  return { isAdmin: found?.isAdmin, isModerator: found?.isModerator };
};

describe('UsersScreen', () => {
  it('lists the accounts with their roles', async () => {
    await renderApp(<UsersScreen />, asAdmin);

    expect(await screen.findByText('Carla Souza (Você)')).toBeTruthy();
    expect(screen.getByText('Administrador · Moderador')).toBeTruthy();
    expect(screen.getByText('bruno@exemplo.invalid')).toBeTruthy();
    expect(screen.getAllByText('Sem papel na plataforma')).toHaveLength(2);
  });

  it('searches by name or e-mail', async () => {
    await renderApp(<UsersScreen />, asAdmin);
    await screen.findByText('Bruno Lima');

    await fireEvent.changeText(screen.getByLabelText('Buscar por nome ou e-mail'), 'bruno');
    await press('Buscar');

    await waitFor(() => expect(screen.queryByText('Ana Ribeiro')).toBeNull());
    expect(screen.getByText('Bruno Lima')).toBeTruthy();
  });

  it('says when nobody is found', async () => {
    await renderApp(<UsersScreen />, asAdmin);
    await screen.findByText('Bruno Lima');

    await fireEvent.changeText(screen.getByLabelText('Buscar por nome ou e-mail'), 'ninguém');
    await press('Buscar');

    expect(await screen.findByText('Nenhuma conta encontrada')).toBeTruthy();
  });

  it('grants the moderation at once', async () => {
    const { mock } = await renderApp(<UsersScreen />, asAdmin);

    await press('Tornar moderador: Bruno Lima');

    expect(await screen.findByText('Papéis de Bruno Lima atualizados.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remover moderador: Bruno Lima' })).toBeTruthy();
    expect(await rolesOf(mock, users.bruno)).toMatchObject({ isModerator: true });
  });

  it('asks before making someone an administrator', async () => {
    const { mock } = await renderApp(<UsersScreen />, asAdmin);

    await press('Tornar administrador: Bruno Lima');
    expect(screen.getByText(/poderá conceder e retirar papéis/)).toBeTruthy();
    await press('Tornar administrador');

    expect(await screen.findByText('Papéis de Bruno Lima atualizados.')).toBeTruthy();
    expect(await rolesOf(mock, users.bruno)).toMatchObject({ isAdmin: true });
  });

  it('keeps the last administrator and says why', async () => {
    await renderApp(<UsersScreen />, asAdmin);

    await press('Remover administrador: Carla Souza');
    expect(screen.getByText(/Você deixará de ver esta área/)).toBeTruthy();
    await press('Remover administrador');

    expect(
      await screen.findByText('Torne outra pessoa administradora antes de remover este papel.'),
    ).toBeTruthy();
  });

  it('is closed to people who are not administrators', async () => {
    await renderApp(<UsersScreen />);

    expect(await screen.findByText('Área restrita a administradores')).toBeTruthy();
  });

  it('offers the link fill above the accounts', async () => {
    await renderApp(<UsersScreen />, asAdmin);

    expect(await screen.findAllByText(/Sem link: \d+/)).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Preencher links' })).toBeTruthy();
    expect(await screen.findByText('Bruno Lima')).toBeTruthy();
  });

  it('shows neither the accounts nor the link fill to who does not administer', async () => {
    await renderApp(<UsersScreen />, { userId: users.ana });

    expect(await screen.findByText('Área restrita a administradores')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Preencher links' })).toBeNull();
    expect(screen.queryByText('Bruno Lima')).toBeNull();
  });
});
