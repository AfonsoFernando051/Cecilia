import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { UsersScreen } from '../../../features/administration/users-screen';

export const metadata: Metadata = { title: t.navigation.users };

export default function Page() {
  return <UsersScreen />;
}
