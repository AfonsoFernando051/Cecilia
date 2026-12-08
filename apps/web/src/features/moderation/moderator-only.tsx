'use client';

import { useIsModerator, useSession, useMessages } from '@missa/app-core';
import type { ReactNode } from 'react';
import { EmptyState, LoadingState } from '../../components/states';

/** Apenas para UX: o servidor recusa quem não é moderador. */
export function ModeratorOnly({ children }: { children: ReactNode }) {
  const t = useMessages();
  const { status } = useSession();
  const isModerator = useIsModerator();
  if (status === 'loading') return <LoadingState />;
  if (!isModerator) {
    return (
      <EmptyState title={t.moderation.restrictedTitle} message={t.moderation.restrictedMessage} />
    );
  }
  return <>{children}</>;
}
