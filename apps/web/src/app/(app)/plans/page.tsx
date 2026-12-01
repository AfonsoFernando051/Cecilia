import type { Metadata } from 'next';
import { PlansScreen } from '../../../features/plans/plans-screen';

export const metadata: Metadata = { title: 'Planos' };

export default function Page() {
  return <PlansScreen />;
}
