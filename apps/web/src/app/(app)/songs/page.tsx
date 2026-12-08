import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { LibraryScreen } from '../../../features/catalog/library-screen';

export const metadata: Metadata = { title: t.navigation.library };

export default function Page() {
  return <LibraryScreen />;
}
