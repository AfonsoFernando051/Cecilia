'use client';

import { invitationCodeFromFragment, useAcceptInvitationLink, useMessages } from '@missa/app-core';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '../../components/ui/button';
import { AuthFrame } from '../auth/auth-frame';
import { SignInScreen, SignUpScreen } from '../auth/auth-screens';
import { useLocationFragment } from '../session/use-location-fragment';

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
  const result = useAcceptInvitationLink(code, () => router.replace('/'));

  if (code && result.status === 'signed-out') {
    return creating ? (
      <SignUpScreen onSignIn={() => setCreating(false)} />
    ) : (
      <SignInScreen onCreateAccount={() => setCreating(true)} />
    );
  }

  const error = !code
    ? t.joining.invalidLink
    : (result.error ?? (result.status === 'error' ? t.joining.sessionFailure : null));
  return (
    <AuthFrame title={t.joining.receivedLink}>
      <p role={error ? 'alert' : 'status'}>{error ?? t.joining.acceptingLink}</p>
      {error && code && (
        <Button variant="outline" onClick={result.retry}>
          {t.joining.retryLink}
        </Button>
      )}
    </AuthFrame>
  );
}
