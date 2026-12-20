import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { WarmupScreen } from '../../../features/warmup/warmup-screen';

export const metadata: Metadata = { title: t.warmup.title };

export default function Page() {
  return <WarmupScreen />;
}
