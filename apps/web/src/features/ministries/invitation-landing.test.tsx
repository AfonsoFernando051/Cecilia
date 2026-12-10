import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { fakeApi, realMinistry } from '../../test/fake-api';
import { fakeGoogleWeb } from '../../test/fake-google';
import { router } from '../../test/next-navigation';
import { renderRealApp } from '../../test/render-real-app';
import { InvitationLanding } from './invitation-landing';

afterEach(() => window.history.replaceState(null, '', '/'));

describe('ministry invitation link', () => {
  it('preserves the code through Google sign-in and accepts the invitation once', async () => {
    window.history.replaceState(null, '', '/invite#code=google-invite');
    const google = fakeGoogleWeb();
    const send = fakeApi({
      'POST /invitations/accept': { status: 200, body: realMinistry },
    });
    const { session } = renderRealApp(
      <InvitationLanding />,
      { me: async () => null, send },
      { google: google.web },
    );

    expect(await screen.findByText('Entre ou crie uma conta para aceitar o convite.')).toBeTruthy();
    expect(send.mock.calls.filter(([path]) => path === '/invitations/accept')).toHaveLength(0);
    await google.deliver('test-google-token');

    await waitFor(() => expect(router.replace).toHaveBeenCalledExactlyOnceWith('/'));
    expect(session.signInWithGoogle).toHaveBeenCalledWith('test-google-token');
    expect(send.mock.calls.filter(([path]) => path === '/invitations/accept')).toEqual([
      ['/invitations/accept', { method: 'POST', body: { code: 'google-invite' } }],
    ]);
  });
});
