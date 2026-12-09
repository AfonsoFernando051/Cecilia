import { MOCK_IDS } from '@missa/api-client/mock';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderCoreHook } from '../test/render-core-hook';
import { useGoogleLink } from './use-google-link';

const open = (options: Parameters<typeof renderCoreHook>[1] = {}) =>
  renderCoreHook(useGoogleLink, { userId: MOCK_IDS.users.ana, ...options });

describe('useGoogleLink (ADR-029)', () => {
  it('says what the account can still link, once it knows how the account signs in', async () => {
    const { result } = await open();

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current).toMatchObject({ linked: false, hasPassword: true });
  });

  it('links with the password and then shows the account as linked', async () => {
    const { result } = await open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    let linked = false;

    await act(async () => {
      linked = await result.current.link('token-do-google', 'minha-senha');
    });

    expect(linked).toBe(true);
    await waitFor(() => expect(result.current.linked).toBe(true));
    expect(result.current.error).toBeNull();
  });

  it('explains a wrong password and stays unlinked', async () => {
    const { result } = await open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    let linked = true;

    await act(async () => {
      linked = await result.current.link('token-do-google', '');
    });

    expect(linked).toBe(false);
    expect(result.current.error).toBe('Senha incorreta.');
    expect(result.current.linked).toBe(false);
  });

  it('explains that the account already has a Google account', async () => {
    const { result } = await open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.link('token-do-google', 'minha-senha');
    });

    await act(async () => {
      await result.current.link('outro-token', 'minha-senha');
    });

    expect(result.current.error).toBe('Sua conta já tem uma conta Google vinculada.');
  });

  it('keeps the explanation of a lost connection', async () => {
    const { result, mock } = await open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    mock.controls.set({ offline: true });

    await act(async () => {
      await result.current.link('token-do-google', 'minha-senha');
    });

    expect(result.current.error).toBe('Verifique a internet e tente de novo.');
  });

  it('clears the explanation on request', async () => {
    const { result } = await open();
    await waitFor(() => expect(result.current.loading).toBe(false));
    await act(async () => {
      await result.current.link('x', '');
    });

    act(() => result.current.clearError());

    expect(result.current.error).toBeNull();
  });

  it('offers the credential request only where the platform has one', async () => {
    const without = await open();
    const withIdentity = await open({ services: { googleIdentity: async () => 'token' } });

    expect(without.result.current.requestCredential).toBeNull();
    expect(withIdentity.result.current.requestCredential).not.toBeNull();
  });
});
