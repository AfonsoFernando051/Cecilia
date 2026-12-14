import { ApiError } from '@missa/api-client';
import type { MockApiClient } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { IdentityProviderError } from '../auth/identity-provider';
import { renderCoreHook } from '../test/render-core-hook';
import { useGoogleLink } from './use-google-link';
import { useGooglePassword } from './use-google-password';

/** A seção do Perfil lê como a conta entra e cria a senha: os dois juntos. */
const useProfileGoogle = () => ({ methods: useGoogleLink(), password: useGooglePassword() });

/** Conta criada pelo Google, que ainda não tem senha; a demonstração não tem nenhuma assim. */
function onlyGoogle(mock: MockApiClient) {
  let hasPassword = false;
  vi.spyOn(mock.client.session, 'signInMethods').mockImplementation(async () => ({
    password: hasPassword,
    google: true,
  }));
  const create = vi.spyOn(mock.client.session, 'createPassword').mockImplementation(async () => {
    hasPassword = true;
  });
  return create;
}

async function open(setup: (mock: MockApiClient) => void = onlyGoogle) {
  const view = await renderCoreHook(useProfileGoogle, { setup });
  await waitFor(() => expect(view.result.current.methods.loading).toBe(false));
  return view;
}

describe('useGooglePassword (ADR-038)', () => {
  it('creates the password and then shows the account as having one', async () => {
    const { result, mock } = await open();
    expect(result.current.methods.hasPassword).toBe(false);
    let created = false;

    await act(async () => {
      created = await result.current.password.create('token-do-google', 'senha-nova-1');
    });

    expect(created).toBe(true);
    expect(mock.client.session.createPassword).toHaveBeenCalledWith({
      idToken: 'token-do-google',
      password: 'senha-nova-1',
    });
    await waitFor(() => expect(result.current.methods.hasPassword).toBe(true));
    expect(result.current.password.error).toBeNull();
  });

  it.each([
    [
      new ApiError('conflict', 'password_already_set'),
      'Sua conta já tem senha. Para trocá-la, use “Esqueci a senha” na tela de entrada.',
    ],
    [
      new ApiError('forbidden', 'other_google_account'),
      'Essa não é a conta Google com que você entra. Escolha a conta Google vinculada à sua conta.',
    ],
    [
      new ApiError('forbidden', 'invalid_google_credential'),
      'O Google não confirmou sua conta. Tente de novo.',
    ],
    [
      new ApiError('unavailable', 'google_sign_in_unavailable'),
      'A entrada com Google está indisponível. Use e-mail e senha.',
    ],
    [new ApiError('rate_limited'), 'Muitas tentativas. Aguarde alguns minutos.'],
    [new ApiError('network'), 'Verifique a internet e tente de novo.'],
  ])('explains the refusal %#, and keeps the account without a password', async (refusal, text) => {
    const { result, mock } = await open((server) => {
      onlyGoogle(server).mockRejectedValueOnce(refusal);
    });
    let created = true;

    await act(async () => {
      created = await result.current.password.create('token-do-google', 'senha-nova-1');
    });

    expect(created).toBe(false);
    expect(result.current.password.error).toBe(text);
    expect(result.current.methods.hasPassword).toBe(false);
    expect(mock.client.session.createPassword).toHaveBeenCalledTimes(1);
  });

  it('refuses in the demonstration, whose accounts all have a password', async () => {
    const { result } = await open(() => undefined);

    await act(async () => {
      await result.current.password.create('token-do-google', 'senha-nova-1');
    });

    expect(result.current.password.error).toMatch(/Sua conta já tem senha/);
  });

  it('explains a failure of the Google sign-in on the device', async () => {
    const { result } = await open();

    act(() => result.current.password.fail(new IdentityProviderError('no_account')));

    expect(result.current.password.error).toBe(
      'Adicione uma conta Google ao aparelho e tente de novo.',
    );
  });

  it('clears the explanation on request', async () => {
    const { result } = await open(() => undefined);
    await act(async () => {
      await result.current.password.create('x', 'senha-nova-1');
    });

    act(() => result.current.password.clearError());

    expect(result.current.password.error).toBeNull();
  });
});
