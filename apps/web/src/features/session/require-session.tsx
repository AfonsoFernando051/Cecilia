'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { useApiMode, useSession } from '@missa/app-core';

/** Guarda de sessão para rotas fora do shell (modo músico). */
export function RequireSession({ children }: { children: ReactNode }) {
  const { status, error, retry } = useSession();
  const router = useRouter();
  const demo = useApiMode() === 'demo';

  useEffect(() => {
    if (status === 'signed-out') router.replace('/sign-in');
    // No modo real estas áreas ainda não estão ligadas à API: volta para a conta.
    else if (status === 'signed-in' && !demo) router.replace('/');
  }, [status, demo, router]);

  if (status === 'signed-in' && demo) return <>{children}</>;
  return (
    <main id="content" className="frame py-10">
      {status === 'error' ? <ErrorState error={error} onRetry={retry} /> : <LoadingState />}
    </main>
  );
}
