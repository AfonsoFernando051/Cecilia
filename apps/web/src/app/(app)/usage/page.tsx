import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { UsageScreen } from '../../../features/administration/usage-screen';

export const metadata: Metadata = { title: t.navigation.usage };

export default function Page() {
  return <UsageScreen />;
}
