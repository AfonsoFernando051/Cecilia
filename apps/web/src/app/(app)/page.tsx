import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { DashboardScreen } from '../../features/dashboard/dashboard-screen';

export const metadata: Metadata = { title: t.navigation.home };

export default function Page() {
  return <DashboardScreen />;
}
