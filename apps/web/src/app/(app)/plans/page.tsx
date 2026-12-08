import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { PlansScreen } from '../../../features/plans/plans-screen';

export const metadata: Metadata = { title: t.navigation.plans };

export default function Page() {
  return <PlansScreen />;
}
