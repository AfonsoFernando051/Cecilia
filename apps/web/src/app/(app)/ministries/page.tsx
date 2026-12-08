import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { MinistriesScreen } from '../../../features/ministries/ministries-screen';

export const metadata: Metadata = { title: t.navigation.ministries };

export default function Page() {
  return <MinistriesScreen />;
}
