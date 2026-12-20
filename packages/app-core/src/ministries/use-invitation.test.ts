import { ApiError } from '@missa/api-client';
import { MOCK_IDS, type MockApiClient } from '@missa/api-client/mock';
import { ptBR } from '@missa/i18n';
import { act, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSession } from '../session/session';
import { renderCoreHook } from '../test/render-core-hook';
import { useActiveMinistry } from './active-ministry';
import { useInvitation, useInvitationLink } from './use-invitation';

const { ministries, users } = MOCK_IDS;
const PENDING = 'invitation-pending';

/** Uma conta nova, que só tem o espaço pessoal. */
const asNewcomer = {
  userId: null,
  setup: async ({ client }: MockApiClient) => {
    await client.session.signUp({
      displayName: 'Pessoa Nova',
      email: 'nova@exemplo.invalid',
      password: '12345678',
    });
  },
};

describe('useInvitation (BR49)', () => {
  const opened = async (onJoined = vi.fn()) => {
    const app = await renderCoreHook(
      () => ({ invitation: useInvitation(onJoined), mine: useActiveMinistry() }),
      asNewcomer,
    );
    await waitFor(() => expect(app.result.current.mine.loaded).toBe(true));
    act(() => app.result.current.invitation.open(PENDING));
    await waitFor(() => expect(app.result.current.invitation.preview).not.toBeNull());
    return { ...app, onJoined };
  };
  const kinds = async (mock: Awaited<ReturnType<typeof opened>>['mock']) =>
    (await mock.client.ministries.listMine()).map(({ ministry }) => ministry.kind);

  it('shows the ministry and the role, and joins nobody by itself', async () => {
    const { result, mock, onJoined } = await opened();

    expect(result.current.invitation.preview).toMatchObject({
      ministry: { id: ministries.parish },
      roleName: 'Músicos',
      alreadyMember: false,
    });
    expect(await kinds(mock)).toEqual(['personal']);
    expect(onJoined).not.toHaveBeenCalled();
  });

  it('joins and selects the ministry only when the person confirms', async () => {
    const { result, mock, onJoined } = await opened();

    act(() => result.current.invitation.join());

    await waitFor(() => expect(onJoined).toHaveBeenCalledOnce());
    expect(await kinds(mock)).toEqual(['group', 'personal']);
    expect(result.current.mine.active?.ministry.id).toBe(ministries.parish);
  });

  it('does not settle for a list of ministries asked before joining', async () => {
    let answerOld = () => {};
    const onJoined = vi.fn();
    const { result } = await renderCoreHook(
      () => ({ invitation: useInvitation(onJoined), mine: useActiveMinistry() }),
      {
        userId: null,
        setup: async (mock) => {
          await asNewcomer.setup(mock);
          const { listMine } = mock.client.ministries;
          const before = await listMine();
          // A primeira leitura demora e só chega depois de a pessoa entrar.
          vi.spyOn(mock.client.ministries, 'listMine')
            .mockImplementationOnce(
              () =>
                new Promise((resolve) => {
                  answerOld = () => resolve(before);
                }),
            )
            .mockImplementation(listMine);
        },
      },
    );
    act(() => result.current.invitation.open(PENDING));
    await waitFor(() => expect(result.current.invitation.preview).not.toBeNull());

    act(() => result.current.invitation.join());
    setTimeout(() => answerOld(), 100);

    await waitFor(() => expect(onJoined).toHaveBeenCalledOnce());
    expect(result.current.mine.active?.ministry.id).toBe(ministries.parish);
  });

  it('sends one request when the person confirms twice', async () => {
    const { result, mock, onJoined } = await opened();
    const accept = vi.spyOn(mock.client.ministries, 'acceptInvitation');

    act(() => {
      result.current.invitation.join();
      result.current.invitation.join();
    });

    await waitFor(() => expect(onJoined).toHaveBeenCalledOnce());
    expect(accept).toHaveBeenCalledOnce();
  });

  it('leaves everything as it was when the person says not now', async () => {
    const { result, mock, onJoined } = await opened();

    act(() => result.current.invitation.dismiss());

    await waitFor(() => expect(result.current.invitation.preview).toBeNull());
    expect(await kinds(mock)).toEqual(['personal']);
    expect(onJoined).not.toHaveBeenCalled();
  });

  it('keeps the invitation on screen when joining fails, to try again', async () => {
    const { result, mock, onJoined } = await opened();
    mock.controls.set({ failNext: 'network' });

    act(() => result.current.invitation.join());

    await waitFor(() => expect(result.current.invitation.error).toBe(ptBR.errors.offline.message));
    expect(result.current.invitation.preview).not.toBeNull();
    act(() => result.current.invitation.join());
    await waitFor(() => expect(onJoined).toHaveBeenCalledOnce());
  });

  it('explains an invitation that cannot be used any more', async () => {
    const { result } = await renderCoreHook(() => useInvitation(vi.fn()), asNewcomer);

    act(() => result.current.open('invitation-expired'));

    await waitFor(() => expect(result.current.error).toBe(ptBR.auth.invalidInvitation));
    expect(result.current.preview).toBeNull();
  });

  it('asks for a new link when the person left the ministry after this one', async () => {
    const { result } = await renderCoreHook(() => useInvitation(vi.fn()), {
      setup: async (mock) => {
        mock.client.ministries.previewInvitation = () =>
          Promise.reject(new ApiError('conflict', 'left'));
      },
    });

    act(() => result.current.open(PENDING));

    await waitFor(() => expect(result.current.error).toBe(ptBR.auth.invitationBeforeLeaving));
  });

  it('only enters the ministry of who already takes part, asking nothing to the server', async () => {
    const onJoined = vi.fn();
    const { result, mock } = await renderCoreHook(
      () => ({ invitation: useInvitation(onJoined), mine: useActiveMinistry() }),
      { userId: users.ana },
    );
    await waitFor(() => expect(result.current.mine.loaded).toBe(true));
    act(() => result.current.mine.select(ministries.youth));
    const accept = vi.spyOn(mock.client.ministries, 'acceptInvitation');
    act(() => result.current.invitation.open(PENDING));
    await waitFor(() => expect(result.current.invitation.preview?.alreadyMember).toBe(true));

    act(() => result.current.invitation.join());

    await waitFor(() => expect(onJoined).toHaveBeenCalledOnce());
    expect(result.current.mine.active?.ministry.id).toBe(ministries.parish);
    expect(accept).not.toHaveBeenCalled();
  });

  it('selects the ministry the person joined on another device after this app was opened', async () => {
    const { result, mock, onJoined } = await opened();
    act(() => result.current.invitation.dismiss());
    await mock.client.ministries.acceptInvitation(PENDING);
    act(() => result.current.invitation.open(PENDING));
    await waitFor(() => expect(result.current.invitation.preview?.alreadyMember).toBe(true));

    act(() => result.current.invitation.join());

    await waitFor(() => expect(onJoined).toHaveBeenCalledOnce());
    expect(result.current.mine.active?.ministry.id).toBe(ministries.parish);
  });
});

describe('useInvitationLink (BR49)', () => {
  it('waits for a session and then opens the invitation, without joining', async () => {
    const onJoined = vi.fn();
    const { result, mock } = await renderCoreHook(
      () => ({ link: useInvitationLink(PENDING, onJoined), session: useSession() }),
      { userId: null },
    );
    await waitFor(() => expect(result.current.link.status).toBe('signed-out'));
    expect(result.current.link.preview).toBeNull();

    await mock.controls.signInAs(users.ana);
    act(() => result.current.session.retry());

    await waitFor(() => expect(result.current.link.preview).not.toBeNull());
    expect(onJoined).not.toHaveBeenCalled();
  });

  it('opens the invitation again after a failure', async () => {
    let fail = true;
    const { result } = await renderCoreHook(() => useInvitationLink(PENDING, vi.fn()), {
      setup: async (mock) => {
        const preview = mock.client.ministries.previewInvitation;
        mock.client.ministries.previewInvitation = (code) =>
          fail ? Promise.reject(new ApiError('network')) : preview(code);
      },
    });
    await waitFor(() => expect(result.current.error).toBe(ptBR.errors.offline.message));
    fail = false;

    act(() => result.current.retry());

    await waitFor(() => expect(result.current.preview).not.toBeNull());
    expect(result.current.error).toBeNull();
  });
});
