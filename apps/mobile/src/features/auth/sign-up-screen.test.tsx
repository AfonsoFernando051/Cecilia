import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderApp } from '../../test/render-app';
import { SignUpScreen } from './sign-up-screen';
import { renderRealApp } from '../../test/render-real-app';
import { watchFieldFocus } from '../../test/field-focus';

const fill = async (password: string, confirmation = password) => {
  await fireEvent.changeText(screen.getByLabelText('Nome'), 'Pessoa Nova');
  await fireEvent.changeText(screen.getByLabelText('E-mail'), 'nova@exemplo.invalid');
  await fireEvent.changeText(screen.getByLabelText('Senha'), password);
  await fireEvent.changeText(screen.getByLabelText('Confirme a senha'), confirmation);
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

  it('says which required fields are empty, without repeating the length rule', async () => {
    const focused = watchFieldFocus();
    const { mock } = await renderApp(<SignUpScreen />, { userId: null });

    await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(focused()).toBe('Nome'));
    expect(screen.getByText('Informe seu nome.')).toBeTruthy();
    expect(screen.getByText('Informe o e-mail.')).toBeTruthy();
    expect(screen.getByText('Informe a senha.')).toBeTruthy();
    expect(screen.getByText('Repita a senha.')).toBeTruthy();
    expect(screen.queryByText('Use pelo menos 8 caracteres.')).toBeNull();
    expect(await mock.client.session.me()).toBeNull();
  });

  it('points at the first field still wrong', async () => {
    const focused = watchFieldFocus();
    await renderApp(<SignUpScreen />, { userId: null });

    await fill('123');

    await waitFor(() => expect(focused()).toBe('Senha'));
  });

  it('refuses a confirmation that differs from the password', async () => {
    const { mock } = await renderApp(<SignUpScreen />, { userId: null });

    await fill('senha-bem-longa', 'senha-bem-lonha');

    expect(screen.getByText('As senhas não são iguais.')).toBeTruthy();
    expect(await mock.client.session.me()).toBeNull();
  });

  it('validates the password length', async () => {
    const { mock } = await renderApp(<SignUpScreen />, { userId: null });

    await fill('123');

    expect(screen.getByText('Use pelo menos 8 caracteres.')).toBeTruthy();
    expect(await mock.client.session.me()).toBeNull();
  });
});

describe('SignUpScreen password limit', () => {
  it('refuses a password over 128 characters before calling the API', async () => {
    const { session } = await renderRealApp(<SignUpScreen />, { me: async () => null });

    await fireEvent.changeText(screen.getByLabelText('Senha'), 'a'.repeat(129));
    await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByText('Use no máximo 128 caracteres.')).toBeTruthy();
    expect(session.signUp).not.toHaveBeenCalled();
  });
});

it('opens privacy information before registration', async () => {
  await renderApp(<SignUpScreen />, { userId: null });
  await fireEvent.press(await screen.findByRole('button', { name: 'Privacidade e termos' }));
  expect(screen.getByText(/Em vigor desde 23 de dezembro de 2026/)).toBeTruthy();
  expect(screen.getAllByText(/Menores de 18 anos/).length).toBeGreaterThan(0);
  expect(screen.getByText(/afonsofernando051@gmail\.com/)).toBeTruthy();
  expect(screen.getByText(/afinador e o Treino vocal usam o microfone/)).toBeTruthy();
  expect(screen.getByText(/extensão vocal.*trocar de conta/)).toBeTruthy();
  expect(screen.getByText(/Minha extensão.*Voltar para grave, média ou aguda/)).toBeTruthy();
});
