'use client';

import { useCanImportSongs, useMessages, useSession } from '@missa/app-core';
import type { ReactNode } from 'react';
import { EmptyState, LoadingState } from '../../components/states';

/** Apenas para UX: o servidor recusa quem não modera nem administra (BR89). */
export function ImportersOnly({ children }: { readonly children: ReactNode }) {
  const t = useMessages();
  const { status } = useSession();
  const allowed = useCanImportSongs();
  if (status === 'loading') return <LoadingState />;
  if (!allowed) {
    return (
      <EmptyState title={t.songImport.restrictedTitle} message={t.songImport.restrictedMessage} />
    );
  }
  return <>{children}</>;
}
