'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { useFeatures, useSession } from '@missa/app-core';

function Waiting() {
  const { status, error, retry } = useSession();
  return (
    <main id="content" className="frame py-10">
      {status === 'error' ? <ErrorState error={error} onRetry={retry} /> : <LoadingState />}
    </main>
  );
}

/** Guarda de sessão para rotas fora do shell: quem não entrou vai para a entrada. */
export function RequireAccount({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'signed-out') router.replace('/sign-in');
  }, [status, router]);

  return status === 'signed-in' ? <>{children}</> : <Waiting />;
}

/**
 * Guarda das áreas de repertório (modo músico). Onde elas ainda não estão ligadas à API
 * (ADR-013), a pessoa volta ao início.
 */
export function RequireSession({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const router = useRouter();
  const connected = useFeatures().setlists;

  useEffect(() => {
    if (status === 'signed-in' && !connected) router.replace('/');
  }, [status, connected, router]);

  return <RequireAccount>{connected ? children : <Waiting />}</RequireAccount>;
}
