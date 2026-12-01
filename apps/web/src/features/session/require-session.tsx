'use client';

import { useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { ErrorState, LoadingState } from '../../components/states';
import { useSession } from '@missa/app-core';

/** Guarda de sessão para rotas fora do shell (modo músico). */
export function RequireSession({ children }: { children: ReactNode }) {
  const { status, error, retry } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (status === 'signed-out') router.replace('/sign-in');
  }, [status, router]);

  if (status === 'signed-in') return <>{children}</>;
  return (
    <main id="content" className="frame py-10">
      {status === 'error' ? <ErrorState error={error} onRetry={retry} /> : <LoadingState />}
    </main>
  );
}
