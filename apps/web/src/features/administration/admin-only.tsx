'use client';

import { useIsAdmin, useMessages, useSession } from '@missa/app-core';
import type { ReactNode } from 'react';
import { EmptyState, LoadingState } from '../../components/states';

/** Apenas para UX: o servidor recusa quem não administra a plataforma. */
export function AdminOnly({ children }: { children: ReactNode }) {
  const t = useMessages();
  const { status } = useSession();
  const isAdmin = useIsAdmin();
  if (status === 'loading') return <LoadingState />;
  if (!isAdmin) {
    return (
      <EmptyState
        title={t.administration.restrictedTitle}
        message={t.administration.restrictedMessage}
      />
    );
  }
  return <>{children}</>;
}
