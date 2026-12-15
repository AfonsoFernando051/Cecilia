/** Vincular o Google à conta, no Perfil, no modo real (ADR-029). */
import { ApiError } from '@missa/api-client';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { fakeGoogleWeb } from '../../test/fake-google';
import { renderApp } from '../../test/render-app';
import { renderRealApp } from '../../test/render-real-app';
import { ProfileScreen } from './profile-screen';

vi.mock('./open-document', () => ({ openDocument: vi.fn() }));

const title = () => screen.queryByRole('heading', { name: 'Entrar com Google' });
/** O formulário só aparece depois de a conta dizer como entra; o título vem antes. */
const linkForm = () => screen.findByLabelText('Sua senha');

/** Como numa rede lenta: a conta demora a dizer como entra, e o título já está na tela. */
const slowSignInMethods = () =>
  vi.fn(
    () =>
      new Promise<{ password: boolean; google: boolean }>((resolve) =>
        setTimeout(() => resolve({ password: true, google: false }), 100),
      ),
  );

async function open(overrides: Parameters<typeof renderRealApp>[1] = {}) {
  const google = fakeGoogleWeb();
  const view = renderRealApp(
    <ProfileScreen />,
    { signInMethods: slowSignInMethods(), ...overrides },
    { google: google.web },
  );
  await screen.findByText('real@exemplo.invalid');
  return { ...view, google };
}

describe('Entrar com Google, no Perfil', () => {
  it('asks for the password and draws the Google button', async () => {
    const { google } = await open();

    expect(await linkForm()).toBeTruthy();
    expect(title()).toBeTruthy();
    expect(google.drawn()).toBe(1);
  });

  it('is not offered without a client ID', async () => {
    renderRealApp(<ProfileScreen />);
    await screen.findByText('real@exemplo.invalid');

    expect(title()).toBeNull();
  });

  it('is not offered in the demonstration', async () => {
    await renderApp(<ProfileScreen />);
    await screen.findByText('ana@exemplo.invalid');

    expect(title()).toBeNull();
  });

  it('links the chosen Google account with the password typed', async () => {
    const user = userEvent.setup();
    const { session, google } = await open();
    await linkForm();
    await user.type(screen.getByLabelText('Sua senha'), 'minha-senha');
    vi.mocked(session.signInMethods).mockResolvedValue({ password: true, google: true });

    await google.deliver('token-do-google');

    await waitFor(() =>
      expect(session.linkGoogle).toHaveBeenCalledWith({
        idToken: 'token-do-google',
        password: 'minha-senha',
      }),
    );
    expect(await screen.findByText(/Conta Google vinculada\./)).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
  });

  it('uses the password as it is when the Google answer arrives, not as it was when the button was drawn', async () => {
    const user = userEvent.setup();
    const { session, google } = await open();
    await linkForm();
    const drawnBefore = google.drawn();

    await user.type(screen.getByLabelText('Sua senha'), 'a');
    await user.type(screen.getByLabelText('Sua senha'), 'bc');
    await google.deliver('token-do-google');

    await waitFor(() =>
      expect(session.linkGoogle).toHaveBeenCalledWith({
        idToken: 'token-do-google',
        password: 'abc',
      }),
    );
    // Digitar não redesenha o botão, que o Google põe num quadro próprio.
    expect(google.drawn()).toBe(drawnBefore);
  });

  it('asks for the password when the Google answer arrives without one', async () => {
    const { session, google } = await open();
    await linkForm();

    await google.deliver('token-do-google');

    expect(await screen.findByText('Digite sua senha para vincular o Google.')).toBeTruthy();
    expect(session.linkGoogle).not.toHaveBeenCalled();
  });

  it.each([
    [new ApiError('forbidden', 'invalid_password'), 'Senha incorreta.'],
    [
      new ApiError('conflict', 'google_already_linked'),
      /já está vinculada a outra conta de Cecília/,
    ],
    [new ApiError('network'), 'Verifique a internet e tente de novo.'],
  ])('explains the refusal %#', async (refusal, message) => {
    const user = userEvent.setup();
    const { session, google } = await open();
    await linkForm();
    await user.type(screen.getByLabelText('Sua senha'), 'minha-senha');
    vi.mocked(session.linkGoogle).mockRejectedValueOnce(refusal);

    await google.deliver('token-do-google');

    expect(await screen.findByText(message)).toBeTruthy();
  });

  it('explains when Google cannot be loaded', async () => {
    const { google } = await open();
    await linkForm();

    await google.fail();

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
  });

  it('only says so when Google is already linked', async () => {
    await open({ signInMethods: async () => ({ password: true, google: true }) });

    expect(await screen.findByText(/Conta Google vinculada\./)).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
  });

  it('says it could not check how the account signs in, instead of offering a link that may fail', async () => {
    await open({
      signInMethods: async () => {
        throw new ApiError('network');
      },
    });

    expect(await screen.findByText(/Não foi possível conferir como você entra/)).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
  });
});

/** Conta criada pelo Google, sem senha: cria a senha no Perfil, e o Google confirma (ADR-038). */
describe('Criar senha na conta do Google, no Perfil', () => {
  const onlyGoogle = () =>
    open({ signInMethods: vi.fn(async () => ({ password: false, google: true })) });

  async function type(
    user: ReturnType<typeof userEvent.setup>,
    password: string,
    again = password,
  ) {
    await user.type(await screen.findByLabelText('Nova senha'), password);
    await user.type(screen.getByLabelText('Repita a nova senha'), again);
  }

  it('offers a password to enter with the e-mail of the account, and the Google button to confirm', async () => {
    const { google } = await onlyGoogle();

    expect(await screen.findByText(/Você entra só com o Google\./)).toBeTruthy();
    expect(
      screen.getByText(/Crie uma senha para entrar também com o e-mail real@exemplo\.invalid/),
    ).toBeTruthy();
    expect(screen.getByLabelText('Nova senha')).toBeTruthy();
    expect(screen.getByLabelText('Repita a nova senha')).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
    expect(google.drawn()).toBe(1);
  });

  it('creates the password with the Google account chosen after typing it', async () => {
    const user = userEvent.setup();
    const { session, google } = await onlyGoogle();
    await type(user, 'senha-nova-1');
    vi.mocked(session.signInMethods).mockResolvedValue({ password: true, google: true });

    await google.deliver('token-do-google');

    await waitFor(() =>
      expect(session.createPassword).toHaveBeenCalledWith({
        idToken: 'token-do-google',
        password: 'senha-nova-1',
      }),
    );
    expect(
      await screen.findByText(
        'Senha criada. Agora você também entra com real@exemplo.invalid e essa senha.',
      ),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Nova senha')).toBeNull();
  });

  it.each([
    ['curta', 'curta', 'Use pelo menos 8 caracteres.'],
    ['senha-nova-1', 'senha-nova-2', 'As senhas não são iguais.'],
  ])('checks the password before using the Google answer (%s)', async (password, again, text) => {
    const user = userEvent.setup();
    const { session, google } = await onlyGoogle();
    await type(user, password, again);

    await google.deliver('token-do-google');

    expect(await screen.findByText(text)).toBeTruthy();
    expect(session.createPassword).not.toHaveBeenCalled();
  });

  it('explains a Google account other than the one of the account', async () => {
    const user = userEvent.setup();
    const { session, google } = await onlyGoogle();
    await type(user, 'senha-nova-1');
    vi.mocked(session.createPassword).mockRejectedValueOnce(
      new ApiError('forbidden', 'other_google_account'),
    );

    await google.deliver('token-do-google');

    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'Essa não é a conta Google com que você entra. Escolha a conta Google vinculada à sua conta.',
    );
    expect(screen.getByLabelText('Nova senha')).toBeTruthy();
  });

  it('explains when Google cannot be loaded', async () => {
    const { google } = await onlyGoogle();
    await screen.findByLabelText('Nova senha');

    await google.fail();

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
  });
});
