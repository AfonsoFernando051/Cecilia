import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { OnboardingScreen } from './onboarding-screen';

const newUser = () =>
  renderApp(<OnboardingScreen />, {
    userId: null,
    setup: ({ client }) =>
      client.session.signUp({
        displayName: 'Nova',
        email: 'nova@exemplo.invalid',
        password: '12345678',
      }),
  });

describe('OnboardingScreen', () => {
  it('creates a ministry', async () => {
    const { mock } = await newUser();

    await fireEvent.changeText(screen.getByLabelText('Nome do ministério'), 'Ministério Novo');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar ministério' }));

    await waitFor(async () =>
      expect((await mock.client.ministries.listMine()).map((m) => m.ministry.name)).toEqual([
        'Ministério Novo',
      ]),
    );
  });

  it('joins with an invitation code', async () => {
    const { mock } = await newUser();

    await fireEvent.changeText(screen.getByLabelText('Código do convite'), 'invitation-pending');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no ministério' }));

    await waitFor(async () => expect(await mock.client.ministries.listMine()).toHaveLength(1));
  });

  it('explains an expired invitation', async () => {
    await newUser();

    await fireEvent.changeText(screen.getByLabelText('Código do convite'), 'invitation-expired');
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar no ministério' }));

    expect(await screen.findByText(/expirou, foi revogado ou já foi usado/)).toBeTruthy();
  });
});
