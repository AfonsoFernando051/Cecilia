import type { Metadata } from 'next';
import { DownloadsScreen } from '../../../features/downloads/downloads-screen';

export const metadata: Metadata = { title: 'Downloads' };

export default function Page() {
  return <DownloadsScreen />;
}
