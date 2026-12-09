import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { JoinMinistryScreen } from '../../../../features/ministries/join-ministry-screen';

export const metadata: Metadata = { title: t.ministries.createOrJoinMinistry };

export default function Page() {
  return <JoinMinistryScreen />;
}
