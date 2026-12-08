import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { ResetPasswordScreen } from '../../../features/auth/auth-screens';

export const metadata: Metadata = { title: t.auth.resetTitle, referrer: 'no-referrer' };

export default function Page() {
  return <ResetPasswordScreen />;
}
