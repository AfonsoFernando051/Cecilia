import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { DashboardScreen } from '../../features/dashboard/dashboard-screen';
import { linkPreview } from '../../features/public-site/link-preview';

export const metadata: Metadata = {
  openGraph: linkPreview('/'),
  title: t.navigation.home,
};

export default function Page() {
  return <DashboardScreen />;
}
