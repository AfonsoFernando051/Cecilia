import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { SupportScreen } from '../../../features/support/support-screen';

export const metadata: Metadata = { title: t.navigation.support };

export default function Page() {
  return <SupportScreen />;
}
