import type { Metadata } from 'next';
import { OfflineCopiesScreen } from '../../features/downloads/offline-copies-screen';
import { RequireAccount } from '../../features/session/require-session';

export const metadata: Metadata = { title: 'Cópias neste aparelho' };

export default function Page() {
  return (
    <RequireAccount>
      <OfflineCopiesScreen />
    </RequireAccount>
  );
}
