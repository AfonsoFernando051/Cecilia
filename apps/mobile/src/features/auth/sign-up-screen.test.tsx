import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { SignUpScreen } from './sign-up-screen';

const fill = async (password: string) => {
  await fireEvent.changeText(screen.getByLabelText('Nome'), 'Pessoa Nova');
  await fireEvent.changeText(screen.getByLabelText('E-mail'), 'nova@exemplo.invalid');
  await fireEvent.changeText(screen.getByLabelText('Senha'), password);
  await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));
};

describe('SignUpScreen', () => {
  it('creates a simulated account', async () => {
    const { mock } = await renderApp(<SignUpScreen />, { userId: null });

    await fill('12345678');

    await waitFor(async () =>
      expect((await mock.client.session.me())?.displayName).toBe('Pessoa Nova'),
    );
  });

  it('validates the password length', async () => {
    const { mock } = await renderApp(<SignUpScreen />, { userId: null });

    await fill('123');

    expect(screen.getByText('Use pelo menos 8 caracteres.')).toBeTruthy();
    expect(await mock.client.session.me()).toBeNull();
  });
});
