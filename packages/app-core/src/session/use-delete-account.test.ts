import { ApiError } from '@missa/api-client';
import { MOCK_IDS } from '@missa/api-client/mock';
import { createInMemoryOfflineStore } from '@missa/sync';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDownloads } from '../downloads/downloads';
import { renderCoreHook } from '../test/render-core-hook';
import { useSession } from './session';
import { useDeleteAccount } from './use-delete-account';

const hook = () => ({
  session: useSession(),
  downloads: useDownloads(),
  deletion: useDeleteAccount(),
});

/** Bruno não administra ministério algum: pode pedir a exclusão na demonstração. */
async function signedInWithACopy() {
  const store = createInMemoryOfflineStore();
  const rendered = await renderCoreHook(hook, {
    userId: MOCK_IDS.users.bruno,
    services: { openOfflineStore: () => store },
  });
  await waitFor(() => expect(rendered.result.current.downloads.ready).toBe(true));
  await act(() => rendered.result.current.downloads.download(MOCK_IDS.events.sundayMass));
  expect(await store.list()).toHaveLength(1);
  return { ...rendered, store };
}

describe('useDeleteAccount (DEM-020)', () => {
  it('removes the copies of the account, signs out and says until when it can be undone', async () => {
    const { result, store } = await signedInWithACopy();
    let purgeAfter: string | null = null;

    await act(async () => {
      purgeAfter = await result.current.deletion.requestDeletion('qualquer');
    });

    expect(purgeAfter).toBe('2026-12-15T12:00:00.000Z');
    await waitFor(() => expect(result.current.session.status).toBe('signed-out'));
    expect(await store.list()).toEqual([]);
  });

  it('lets the platform leave the screen, once the copies are gone, instead of signing out in place', async () => {
    const store = createInMemoryOfflineStore();
    const copiesWhenLeaving: number[] = [];
    const leave = vi.fn(async () => {
      copiesWhenLeaving.push((await store.list()).length);
    });
    const { result } = await renderCoreHook(
      () => ({ session: useSession(), deletion: useDeleteAccount({ leave }) }),
      { userId: MOCK_IDS.users.bruno, services: { openOfflineStore: () => store } },
    );
    await waitFor(() => expect(result.current.session.status).toBe('signed-in'));

    await act(async () => {
      await result.current.deletion.requestDeletion('qualquer');
    });

    expect(leave).toHaveBeenCalledOnce();
    expect(copiesWhenLeaving).toEqual([0]);
    expect(result.current.session.status).toBe('signed-in');
    // Enquanto a tela não sai, não se pede de novo.
    expect(result.current.deletion.pending).toBe(true);
  });

  it('still leaves when the copies cannot be erased: the request was already accepted', async () => {
    const store = createInMemoryOfflineStore();
    store.clear = () => Promise.reject(new Error('disk'));
    const { result } = await renderCoreHook(hook, {
      userId: MOCK_IDS.users.bruno,
      services: { openOfflineStore: () => store },
    });
    await waitFor(() => expect(result.current.downloads.ready).toBe(true));
    let purgeAfter: string | null = null;

    await act(async () => {
      purgeAfter = await result.current.deletion.requestDeletion('qualquer');
    });

    expect(purgeAfter).not.toBeNull();
    await waitFor(() => expect(result.current.session.status).toBe('signed-out'));
  });

  it.each([
    [new ApiError('forbidden', 'invalid_password'), 'Senha incorreta.'],
    [
      new ApiError('conflict', 'last_administrator'),
      'Você é a única pessoa que administra um ministério com outros membros, contando quem pediu exclusão e ainda pode voltar. Passe a administração a alguém antes de excluir a conta.',
    ],
    [
      new ApiError('conflict', 'last_platform_administrator'),
      'Você é a única pessoa que administra a plataforma. Torne outra pessoa administradora antes de excluir a conta.',
    ],
    [new ApiError('rate_limited'), 'Muitas tentativas. Aguarde alguns minutos.'],
    [
      new ApiError('network'),
      'Não foi possível pedir a exclusão. Verifique a conexão e tente de novo.',
    ],
  ])('keeps the account and its copies when the server refuses with %s', async (error, message) => {
    const { result, mock, store } = await signedInWithACopy();
    mock.client.session.requestAccountDeletion = () => Promise.reject(error);
    let purgeAfter: string | null = 'untouched';

    await act(async () => {
      purgeAfter = await result.current.deletion.requestDeletion('qualquer');
    });

    expect(purgeAfter).toBeNull();
    expect(result.current.deletion.error).toBe(message);
    expect(result.current.session.status).toBe('signed-in');
    expect(await store.list()).toHaveLength(1);
  });
});
