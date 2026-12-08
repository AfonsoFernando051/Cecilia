import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { ProfileScreen } from '../../../features/profile/profile-screen';

export const metadata: Metadata = { title: t.profile.title };

export default function Page() {
  return <ProfileScreen />;
}
