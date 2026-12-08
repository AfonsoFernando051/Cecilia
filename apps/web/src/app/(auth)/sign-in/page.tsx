import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { SignInScreen } from '../../../features/auth/auth-screens';

export const metadata: Metadata = { title: t.auth.enterTitle };

export default function Page() {
  return <SignInScreen />;
}
