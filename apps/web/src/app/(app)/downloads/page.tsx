import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { DownloadsScreen } from '../../../features/downloads/downloads-screen';

export const metadata: Metadata = { title: t.navigation.downloads };

export default function Page() {
  return <DownloadsScreen />;
}
