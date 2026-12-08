import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { LoadingState } from '../../components/states';
import { OfflineEntry } from '../../features/downloads/offline-entry';
import { RequireAccount } from '../../features/session/require-session';

export const metadata: Metadata = { title: t.downloads.deviceCopies };

export default function Page() {
  return (
    <RequireAccount>
      <Suspense
        fallback={
          <main id="content">
            <LoadingState />
          </main>
        }
      >
        <OfflineEntry />
      </Suspense>
    </RequireAccount>
  );
}
