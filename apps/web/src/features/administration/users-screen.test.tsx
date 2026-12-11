import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp } from '../../test/render-app';
import { UsersScreen } from './users-screen';

const { users } = MOCK_IDS;
const asAdmin = { userId: users.carla };

const accounts = () => screen.findByRole('list', { name: 'Contas' });

async function rowOf(name: string) {
  const list = await accounts();
  const found = within(list)
    .getAllByRole('listitem')
    .find((item) => within(item).queryByText(name));
  if (!found) throw new Error(`Conta fora da lista: ${name}`);
  return found;
}

const rolesOf = async (mock: MockApiClient, userId: string) => {
  await mock.controls.signInAs(userId);
  const found = await mock.client.session.me();
  return { isAdmin: found?.isAdmin, isModerator: found?.isModerator };
};

describe('UsersScreen', () => {
  it('lists the accounts with their roles', async () => {
    await renderApp(<UsersScreen />, asAdmin);

    const own = await rowOf('Carla Souza');
    expect(within(own).getByText('Você')).toBeTruthy();
    expect(within(own).getByText('Administrador · Moderador')).toBeTruthy();
    const other = await rowOf('Bruno Lima');
    expect(within(other).getByText('bruno@exemplo.invalid')).toBeTruthy();
    expect(within(other).getByText('Sem papel na plataforma')).toBeTruthy();
  });

  it('searches by name or e-mail', async () => {
    const user = userEvent.setup();
    await renderApp(<UsersScreen />, asAdmin);
    await accounts();

    await user.type(screen.getByLabelText('Buscar por nome ou e-mail'), 'bruno{Enter}');

    await waitFor(async () =>
      expect(within(await accounts()).getAllByRole('listitem')).toHaveLength(1),
    );
  });

  it('says when nobody is found', async () => {
    const user = userEvent.setup();
    await renderApp(<UsersScreen />, asAdmin);
    await accounts();

    await user.type(screen.getByLabelText('Buscar por nome ou e-mail'), 'ninguém{Enter}');

    expect(await screen.findByText('Nenhuma conta encontrada')).toBeTruthy();
  });

  it('grants the moderation at once', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<UsersScreen />, asAdmin);

    await user.click(await screen.findByRole('button', { name: 'Tornar moderador: Bruno Lima' }));

    expect(await screen.findByText('Papéis de Bruno Lima atualizados.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Remover moderador: Bruno Lima' })).toBeTruthy();
    expect(await rolesOf(mock, users.bruno)).toMatchObject({ isModerator: true });
  });

  it('asks before making someone an administrator', async () => {
    const user = userEvent.setup();
    const { mock } = await renderApp(<UsersScreen />, asAdmin);

    await user.click(
      await screen.findByRole('button', { name: 'Tornar administrador: Bruno Lima' }),
    );
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/poderá conceder e retirar papéis/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Tornar administrador' }));

    expect(await screen.findByText('Papéis de Bruno Lima atualizados.')).toBeTruthy();
    expect(await rolesOf(mock, users.bruno)).toMatchObject({ isAdmin: true });
  });

  it('keeps the last administrator and says why', async () => {
    const user = userEvent.setup();
    await renderApp(<UsersScreen />, asAdmin);

    await user.click(
      await screen.findByRole('button', { name: 'Remover administrador: Carla Souza' }),
    );
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).getByText(/Você deixará de ver esta área/)).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: 'Remover administrador' }));

    expect(
      await screen.findByText('Torne outra pessoa administradora antes de remover este papel.'),
    ).toBeTruthy();
  });

  it('is closed to people who are not administrators', async () => {
    await renderApp(<UsersScreen />);

    expect(await screen.findByText('Área restrita a administradores')).toBeTruthy();
    expect(screen.queryByRole('list', { name: 'Contas' })).toBeNull();
  });

  it('offers the link fill above the accounts', async () => {
    await renderApp(<UsersScreen />, asAdmin);

    expect(await screen.findByRole('region', { name: 'Preencher links' })).toBeTruthy();
    expect(await accounts()).toBeTruthy();
  });

  it('shows neither the accounts nor the link fill to who does not administer', async () => {
    await renderApp(<UsersScreen />, { userId: users.ana });

    expect(await screen.findByText('Área restrita a administradores')).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'Preencher links' })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Contas' })).toBeNull();
  });
});
