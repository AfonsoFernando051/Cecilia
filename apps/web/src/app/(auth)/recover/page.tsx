import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { RecoverScreen } from '../../../features/auth/auth-screens';

export const metadata: Metadata = { title: t.auth.recoverTitle };

export default function Page() {
  return <RecoverScreen />;
}
