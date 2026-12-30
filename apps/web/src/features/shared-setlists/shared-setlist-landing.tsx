'use client';

import { sharedSetlistCodeFromFragment, useMessages, useSession } from '@missa/app-core';
import { useState } from 'react';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { AuthFrame } from '../auth/auth-frame';
import { SignInScreen, SignUpScreen } from '../auth/auth-screens';
import { useLocationFragment } from '../session/use-location-fragment';
import { SharedMusicianScreen } from '../musician-mode/musician-screen';
import { MOMENT_SCOPE } from '../musician-mode/play-path';
import { AppShell } from '../shell/app-shell';
import { SharedSetlistScreen } from './shared-setlist-screen';
import { VisitorFrame } from './visitor-frame';

/**
 * Onde o link de um repertório chega (BR40). Quem não tem conta vê e toca; para usar as músicas,
 * entra ou cria a conta aqui mesmo, e o código continua no fragmento do endereço.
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
  const params = new URLSearchParams(fragment.slice(1));
  const item = Number.parseInt(params.get('item') ?? '', 10);
  return (
    <SharedSetlistFlow
      key={fragment}
      code={sharedSetlistCodeFromFragment(fragment)}
      item={Number.isNaN(item) ? null : item}
      momentOnly={params.get('scope') === MOMENT_SCOPE}
    />
  );
}

function SharedSetlistFlow({
  code,
  item,
  momentOnly,
}: {
  code: string | null;
  item: number | null;
  momentOnly: boolean;
}) {
  const t = useMessages();
  const session = useSession();
  const [access, setAccess] = useState<'sign-in' | 'sign-up' | null>(null);
  // O modo músico abre aqui mesmo; `item` e `scope` no fragmento são a volta do afinador.
  const [playing, setPlaying] = useState(item === null ? null : { item, momentOnly });

  const visiting = session.status === 'signed-out';
  if (visiting && access) {
    return access === 'sign-up' ? (
      <SignUpScreen onSignIn={() => setAccess('sign-in')} />
    ) : (
      <SignInScreen onCreateAccount={() => setAccess('sign-up')} />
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
      <SharedMusicianScreen
        code={code}
        initialItem={playing.item}
        momentOnly={playing.momentOnly}
        onExit={() => setPlaying(null)}
      />
    );
  }
  const visitor = visiting
    ? { onSignIn: () => setAccess('sign-in'), onCreateAccount: () => setAccess('sign-up') }
    : null;
  const content = code ? (
    <SharedSetlistScreen
      code={code}
      onPlay={() => setPlaying({ item: 1, momentOnly: false })}
      visitor={visitor}
    />
  ) : (
    <EmptyState title={t.sharedSetlist.receivedLink} message={t.sharedSetlist.invalidLink} />
  );
  return visitor ? (
    <VisitorFrame onSignIn={visitor.onSignIn}>{content}</VisitorFrame>
  ) : (
    <AppShell>{content}</AppShell>
  );
}
