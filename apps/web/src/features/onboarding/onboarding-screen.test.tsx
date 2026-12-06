import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { router } from '../../test/next-navigation';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { OnboardingScreen } from './onboarding-screen';

async function newUser() {
  const app = await renderApp(<OnboardingScreen />, { userId: null });
  await app.mock.client.session.signUp({
    displayName: 'Pessoa Nova',
    email: 'nova@exemplo.invalid',
    password: '12345678',
  });
  return app;
}

describe('OnboardingScreen', () => {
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

describe('OnboardingScreen in real mode', () => {
  it('goes home, since ministries are not connected to the API yet', async () => {
    renderRealApp(<OnboardingScreen />);

    await waitFor(() => expect(router.replace).toHaveBeenCalledWith('/'));
    expect(screen.queryByLabelText('Nome do ministério')).toBeNull();
  });
});
