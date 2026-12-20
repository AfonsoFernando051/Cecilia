import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeApi, realMinistry } from '../../test/fake-api';
import { fakeGoogleWeb } from '../../test/fake-google';
import { router } from '../../test/next-navigation';
import { renderRealApp } from '../../test/render-real-app';
import { InvitationLanding } from './invitation-landing';

afterEach(() => window.history.replaceState(null, '', '/'));

const preview = { ministry: realMinistry, roleName: 'Músicos', alreadyMember: false };
const accepted = (send: ReturnType<typeof fakeApi>) =>
  send.mock.calls.filter(([path]) => path === '/invitations/accept');

describe('ministry invitation link (BR49)', () => {
  it('asks before joining, and joins when the person confirms', async () => {
    window.history.replaceState(null, '', '/invite#code=open-invite');
    const send = fakeApi({
      'POST /invitations/preview': { status: 200, body: preview },
      'POST /invitations/accept': { status: 200, body: realMinistry },
    });
    renderRealApp(<InvitationLanding />, { send });

    expect(
      await screen.findByText(`Você recebeu um convite para entrar em ${realMinistry.name}.`),
    ).toBeTruthy();
    expect(screen.getByText('Seu papel será Músicos.')).toBeTruthy();
    expect(accepted(send)).toEqual([]);
    expect(router.replace).not.toHaveBeenCalled();

    await userEvent.setup().click(screen.getByRole('button', { name: 'Entrar no ministério' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith('/'));
    expect(accepted(send)).toHaveLength(1);
  });

  it('joins nothing when the person says not now', async () => {
    window.history.replaceState(null, '', '/invite#code=open-invite');
    const send = fakeApi({ 'POST /invitations/preview': { status: 200, body: preview } });
    renderRealApp(<InvitationLanding />, { send });

    await userEvent.setup().click(await screen.findByRole('button', { name: 'Agora não' }));

    expect(router.replace).toHaveBeenCalledExactlyOnceWith('/');
    expect(accepted(send)).toEqual([]);
  });

  it('opens the ministry of who already takes part', async () => {
    window.history.replaceState(null, '', '/invite#code=open-invite');
    const send = fakeApi({
      'POST /invitations/preview': { status: 200, body: { ...preview, alreadyMember: true } },
    });
    renderRealApp(<InvitationLanding />, { send });

    expect(await screen.findByText(`Você já participa de ${realMinistry.name}.`)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Agora não' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Abrir o ministério' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith('/'));
    expect(accepted(send)).toEqual([]);
  });

  it('asks for a new link when this one is from before the person left', async () => {
    window.history.replaceState(null, '', '/invite#code=old-invite');
    renderRealApp(<InvitationLanding />, {
      send: fakeApi({ 'POST /invitations/preview': { status: 409, body: { message: 'left' } } }),
    });

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Este convite é de antes da sua saída do ministério. Peça um novo à coordenação.',
    );
    expect(screen.queryByRole('button', { name: 'Entrar no ministério' })).toBeNull();
  });

  it('preserves the code through Google sign-in and still asks before joining', async () => {
    window.history.replaceState(null, '', '/invite#code=google-invite');
    const google = fakeGoogleWeb();
    const send = fakeApi({
      'POST /invitations/preview': { status: 200, body: preview },
      'POST /invitations/accept': { status: 200, body: realMinistry },
    });
    const { session } = renderRealApp(
      <InvitationLanding />,
      { me: async () => null, send },
      { google: google.web },
    );

    expect(await screen.findByText('Entre ou crie uma conta para aceitar o convite.')).toBeTruthy();
    expect(send.mock.calls.filter(([path]) => path.startsWith('/invitations'))).toEqual([]);
    await google.deliver('test-google-token');
    await userEvent
      .setup()
      .click(await screen.findByRole('button', { name: 'Entrar no ministério' }));

    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith('/'));
    expect(session.signInWithGoogle).toHaveBeenCalledWith('test-google-token');
    expect(accepted(send)).toEqual([
      ['/invitations/accept', { method: 'POST', body: { code: 'google-invite' } }],
    ]);
  });
});
