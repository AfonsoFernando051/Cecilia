import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { NotificationsScreen } from '../../../../features/profile/profile-subscreens';

export const metadata: Metadata = { title: t.notifications.title };

export default function Page() {
  return <NotificationsScreen />;
}
