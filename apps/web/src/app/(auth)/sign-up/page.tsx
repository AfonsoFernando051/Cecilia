import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { SignUpScreen } from '../../../features/auth/auth-screens';

export const metadata: Metadata = { title: t.auth.createAccount };

export default function Page() {
  return <SignUpScreen />;
}
