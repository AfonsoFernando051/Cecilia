'use client';

import { sharedSetlistCodeFromFragment, useMessages, useSession } from '@missa/app-core';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { AuthFrame } from '../auth/auth-frame';
import { SignInScreen, SignUpScreen } from '../auth/auth-screens';
import { useLocationFragment } from '../session/use-location-fragment';
import { SharedMusicianScreen } from '../musician-mode/musician-screen';
import { AppShell } from '../shell/app-shell';
import { SharedSetlistScreen } from './shared-setlist-screen';

/**
 * Onde o link de um repertório chega (BR40). Quem não entrou entra ou cria a conta aqui mesmo,
 * como no convite, e o código continua no fragmento do endereço.
 */
export function SharedSetlistLanding() {
  const fragment = useLocationFragment();
  const t = useMessages();
  if (fragment === null) {
    return (
      <AuthFrame title={t.sharedSetlist.receivedLink}>
        <p role="status">{t.navigation.openingApp}</p>
      </AuthFrame>
    );
  }
  const item = Number.parseInt(new URLSearchParams(fragment.slice(1)).get('item') ?? '', 10);
  return (
    <SharedSetlistFlow
      key={fragment}
      code={sharedSetlistCodeFromFragment(fragment)}
      item={Number.isNaN(item) ? null : item}
    />
  );
}

function SharedSetlistFlow({ code, item }: { code: string | null; item: number | null }) {
  const t = useMessages();
  const session = useSession();
  const [creating, setCreating] = useState(false);
  // O modo músico abre aqui mesmo; `item` no fragmento é a volta do afinador.
  const [playing, setPlaying] = useState<number | null>(item);

  if (session.status === 'signed-out') {
    return creating ? (
      <SignUpScreen onSignIn={() => setCreating(false)} />
    ) : (
      <SignInScreen onCreateAccount={() => setCreating(true)} />
    );
  }
  if (session.status === 'error') {
    return (
      <AuthFrame title={t.sharedSetlist.receivedLink}>
        <ErrorState error={session.error} onRetry={session.retry} />
      </AuthFrame>
    );
  }
  if (session.status === 'loading') {
    return (
      <AuthFrame title={t.sharedSetlist.receivedLink}>
        <LoadingState label={t.sharedSetlist.opening} />
      </AuthFrame>
    );
  }
  if (code && playing !== null) {
    return (
      <SharedMusicianScreen code={code} initialItem={playing} onExit={() => setPlaying(null)} />
    );
  }
  return (
    <AppShell>
      {code ? (
        <SharedSetlistScreen code={code} onPlay={() => setPlaying(1)} />
      ) : (
        <EmptyState title={t.sharedSetlist.receivedLink} message={t.sharedSetlist.invalidLink} />
      )}
    </AppShell>
  );
}
