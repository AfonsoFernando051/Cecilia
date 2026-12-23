'use client';

import { invitationCodeFromFragment, useInvitationLink, useMessages } from '@missa/app-core';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { AuthFrame } from '../auth/auth-frame';
import { SignInScreen, SignUpScreen } from '../auth/auth-screens';
import { useLocationFragment } from '../session/use-location-fragment';
import { InvitationDecision } from './invitation-decision';

export function InvitationLanding() {
  const fragment = useLocationFragment();
  const t = useMessages();
  if (fragment === null)
    return (
      <AuthFrame title={t.joining.receivedLink}>
        <p role="status">{t.navigation.openingApp}</p>
      </AuthFrame>
    );
  return <InvitationFlow key={fragment} code={invitationCodeFromFragment(fragment)} />;
}

function InvitationFlow({ code }: { code: string | null }) {
  const t = useMessages();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const leave = () => router.replace('/');
  const invitation = useInvitationLink(code, leave);

  if (code && invitation.status === 'signed-out') {
    return creating ? (
      <SignUpScreen onSignIn={() => setCreating(false)} />
    ) : (
      <SignInScreen onCreateAccount={() => setCreating(true)} />
    );
  }

  if (invitation.preview) {
    return (
      <AuthFrame title={t.joining.receivedLink}>
        <InvitationDecision
          preview={invitation.preview}
          pending={invitation.pending}
          error={invitation.error}
          onJoin={invitation.join}
          onDismiss={leave}
        />
      </AuthFrame>
    );
  }

  const error = !code
    ? t.joining.invalidLink
    : (invitation.error ?? (invitation.status === 'error' ? t.joining.sessionFailure : null));
  return (
    <AuthFrame title={t.joining.receivedLink}>
      <p role={error ? 'alert' : 'status'}>{error ?? t.joining.openingLink}</p>
      {error && code && (
        <Button variant="outline" onClick={invitation.retry}>
          {t.joining.retryLink}
        </Button>
      )}
    </AuthFrame>
  );
}
