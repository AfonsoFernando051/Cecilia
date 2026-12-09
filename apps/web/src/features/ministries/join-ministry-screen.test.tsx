import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { fakeApi } from '../../test/fake-api';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { JoinMinistryScreen } from './join-ministry-screen';

/** Uma conta recém-criada, só com o espaço pessoal, já conectada quando a tela abre. */
async function newUser() {
  const app = await renderApp(<JoinMinistryScreen />, {
    userId: null,
    setup: (mock) =>
      mock.client.session.signUp({
        displayName: 'Pessoa Nova',
        email: 'nova@exemplo.invalid',
        password: '12345678',
      }),
  });
  await screen.findByRole('heading', { level: 1, name: 'Criar ou entrar em um ministério' });
  return app;
}

describe('JoinMinistryScreen', () => {
  it('creates a ministry without asking for a community', async () => {
    const user = userEvent.setup();
    const { mock } = await newUser();

    await user.type(screen.getByLabelText('Nome do ministério'), 'Ministério da Manhã');
    expect(screen.queryByLabelText('Comunidade')).toBeNull();
    expect(screen.queryByText(/comunidade/i)).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Criar ministério' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect((await mock.client.ministries.listMine()).map((m) => m.ministry.name)).toEqual([
      'Ministério da Manhã',
      'Meu espaço',
    ]);
  });

  it('joins a ministry with an invitation code', async () => {
    const user = userEvent.setup();
    await newUser();

    await user.type(screen.getByLabelText('Código do convite'), 'invitation-pending');
    await user.click(screen.getByRole('button', { name: 'Entrar no ministério' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
  });

  it('explains when an invitation expired', async () => {
    const user = userEvent.setup();
    await newUser();

    await user.type(screen.getByLabelText('Código do convite'), 'invitation-expired');
    await user.click(screen.getByRole('button', { name: 'Entrar no ministério' }));

    expect(await screen.findByText(/expirou, foi revogado ou já foi usado/)).toBeTruthy();
  });
});

describe('JoinMinistryScreen in real mode', () => {
  it('creates a ministry through the API', async () => {
    const user = userEvent.setup();
    const { session } = renderRealApp(<JoinMinistryScreen />, {
      send: fakeApi({ 'GET /ministries': { status: 200, body: [] } }),
    });

    await user.type(await screen.findByLabelText('Nome do ministério'), 'Coro real');
    await user.click(screen.getByRole('button', { name: 'Criar ministério' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(session.send).toHaveBeenCalledWith('/ministries', {
      method: 'POST',
      body: { name: 'Coro real' },
    });
  });

  it('does not suggest the invitation code of the demonstration', async () => {
    renderRealApp(<JoinMinistryScreen />);

    expect(await screen.findByLabelText('Código do convite')).toBeTruthy();
    expect(screen.queryByText('invitation-pending')).toBeNull();
  });
});
