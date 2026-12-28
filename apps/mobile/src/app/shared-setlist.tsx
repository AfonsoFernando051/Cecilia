import { sharedSetlistCodeFromFragment, useMessages, useSession } from '@missa/app-core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { SignUpScreen } from '../features/auth/sign-up-screen';
import { SharedSetlistScreen } from '../features/shared-setlists/shared-setlist-screen';
import { Screen } from '../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../ui/states';

/**
 * Onde o link de um repertório chega (BR40). Quem não tem conta vê e toca; para usar as músicas,
 * entra ou cria a conta aqui mesmo, sem perder o link.
 */
export default function SharedSetlistRoute() {
  const params = useLocalSearchParams<{ '#'?: string }>();
  const fragment = typeof params['#'] === 'string' ? params['#'] : '';
  return <SharedSetlistFlow key={fragment} code={sharedSetlistCodeFromFragment(fragment)} />;
}

function SharedSetlistFlow({ code }: { code: string | null }) {
  const t = useMessages();
  const session = useSession();
  const [access, setAccess] = useState<'sign-in' | 'sign-up' | null>(null);

  const visiting = session.status === 'signed-out';
  if (visiting && access) {
    return access === 'sign-up' ? (
      <SignUpScreen onSignIn={() => setAccess('sign-in')} />
    ) : (
      <SignInScreen onCreateAccount={() => setAccess('sign-up')} />
    );
  }
  const ready = visiting || session.status === 'signed-in';
  if (ready && code) {
    return (
      <SharedSetlistScreen
        code={code}
        visitor={
          visiting
            ? {
                onSignIn: () => setAccess('sign-in'),
                onCreateAccount: () => setAccess('sign-up'),
              }
            : null
        }
      />
    );
  }
  return (
    <Screen title={t.sharedSetlist.receivedLink} back>
      {session.status === 'loading' && <LoadingState label={t.sharedSetlist.opening} />}
      {session.status === 'error' && <ErrorState error={session.error} onRetry={session.retry} />}
      {ready && !code && (
        <EmptyState title={t.sharedSetlist.receivedLink} message={t.sharedSetlist.invalidLink} />
      )}
    </Screen>
  );
}
