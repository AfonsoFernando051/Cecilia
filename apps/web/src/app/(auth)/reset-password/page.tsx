import type { Metadata } from 'next';
import { ResetPasswordScreen } from '../../../features/auth/auth-screens';

export const metadata: Metadata = { title: 'Redefinir senha', referrer: 'no-referrer' };

export default function Page() {
  return <ResetPasswordScreen />;
}
