import { sharedSetlistCodeFromFragment, useMessages, useSession } from '@missa/app-core';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { SignInScreen } from '../features/auth/sign-in-screen';
import { SignUpScreen } from '../features/auth/sign-up-screen';
import { SharedSetlistScreen } from '../features/shared-setlists/shared-setlist-screen';
import { Screen } from '../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../ui/states';

/**
 * Onde o link de um repertório chega (BR40). Quem não entrou entra ou cria a conta aqui mesmo,
 * como no convite, sem perder o link.
 */
export default function SharedSetlistRoute() {
  const params = useLocalSearchParams<{ '#'?: string }>();
  const fragment = typeof params['#'] === 'string' ? params['#'] : '';
  return <SharedSetlistFlow key={fragment} code={sharedSetlistCodeFromFragment(fragment)} />;
}

function SharedSetlistFlow({ code }: { code: string | null }) {
  const t = useMessages();
  const session = useSession();
  const [creating, setCreating] = useState(false);

  if (session.status === 'signed-out') {
    return creating ? (
      <SignUpScreen onSignIn={() => setCreating(false)} />
    ) : (
      <SignInScreen onCreateAccount={() => setCreating(true)} />
    );
  }
  if (session.status === 'signed-in' && code) return <SharedSetlistScreen code={code} />;
  return (
    <Screen title={t.sharedSetlist.receivedLink} back>
      {session.status === 'loading' && <LoadingState label={t.sharedSetlist.opening} />}
      {session.status === 'error' && <ErrorState error={session.error} onRetry={session.retry} />}
      {session.status === 'signed-in' && !code && (
        <EmptyState title={t.sharedSetlist.receivedLink} message={t.sharedSetlist.invalidLink} />
      )}
    </Screen>
  );
}
