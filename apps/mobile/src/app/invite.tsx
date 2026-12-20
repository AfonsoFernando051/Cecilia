import { invitationCodeFromFragment, useInvitationLink, useMessages } from '@missa/app-core';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { SignUpScreen } from '../features/auth/sign-up-screen';
import { InvitationDecision } from '../features/ministry/invitation-decision';
import { Button } from '../ui/button';
import { Screen } from '../ui/screen';
import { LoadingState, StatusMessage } from '../ui/states';

export default function InvitationRoute() {
  const params = useLocalSearchParams<{ '#'?: string }>();
  const fragment = typeof params['#'] === 'string' ? params['#'] : '';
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
      <Screen title={t.joining.receivedLink} back>
        <InvitationDecision
          preview={invitation.preview}
          pending={invitation.pending}
          error={invitation.error}
          onJoin={invitation.join}
          onDismiss={leave}
        />
      </Screen>
    );
  }

  const error = !code
    ? t.joining.invalidLink
    : (invitation.error ?? (invitation.status === 'error' ? t.joining.sessionFailure : null));
  return (
    <Screen title={t.joining.receivedLink} back>
      {error ? (
        <>
          <StatusMessage>{error}</StatusMessage>
          {code && (
            <Button label={t.joining.retryLink} variant="outline" onPress={invitation.retry} />
          )}
        </>
      ) : (
        <LoadingState label={t.joining.openingLink} />
      )}
    </Screen>
  );
}
