'use client';

import { useIsModerator, useSession } from '@missa/app-core';
import type { ReactNode } from 'react';
import { EmptyState, LoadingState } from '../../components/states';

/** Apenas para UX: o servidor recusa quem não é moderador. */
export function ModeratorOnly({ children }: { children: ReactNode }) {
  const { status } = useSession();
  const isModerator = useIsModerator();
  if (status === 'loading') return <LoadingState />;
  if (!isModerator) {
    return (
      <EmptyState
        title="Área restrita a moderadores"
        message="A moderação do catálogo é separada dos papéis nos ministérios."
      />
    );
  }
  return <>{children}</>;
}
