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

async function open(overrides: Parameters<typeof renderRealApp>[1] = {}) {
  const google = fakeGoogleWeb();
  const view = renderRealApp(<ProfileScreen />, overrides, { google: google.web });
  await screen.findByText('real@exemplo.invalid');
  return { ...view, google };
}

describe('Entrar com Google, no Perfil', () => {
  it('asks for the password and draws the Google button', async () => {
    const { google } = await open();

    expect(await screen.findByRole('heading', { name: 'Entrar com Google' })).toBeTruthy();
    expect(screen.getByLabelText('Sua senha')).toBeTruthy();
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
    await screen.findByRole('heading', { name: 'Entrar com Google' });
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
    await screen.findByRole('heading', { name: 'Entrar com Google' });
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
    await screen.findByRole('heading', { name: 'Entrar com Google' });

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
    await screen.findByRole('heading', { name: 'Entrar com Google' });
    await user.type(screen.getByLabelText('Sua senha'), 'minha-senha');
    vi.mocked(session.linkGoogle).mockRejectedValueOnce(refusal);

    await google.deliver('token-do-google');

    expect(await screen.findByText(message)).toBeTruthy();
  });

  it('explains when Google cannot be loaded', async () => {
    const { google } = await open();
    await screen.findByRole('heading', { name: 'Entrar com Google' });

    await google.fail();

    expect(await screen.findByText(/Não foi possível continuar com Google/)).toBeTruthy();
  });

  it('only says so when Google is already linked', async () => {
    await open({ signInMethods: async () => ({ password: true, google: true }) });

    expect(await screen.findByText(/Conta Google vinculada\./)).toBeTruthy();
    expect(screen.queryByLabelText('Sua senha')).toBeNull();
  });

  it('explains how to add a password to an account that only has Google', async () => {
    await open({ signInMethods: async () => ({ password: false, google: true }) });

    expect(await screen.findByText(/Você entra com o Google/)).toBeTruthy();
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
