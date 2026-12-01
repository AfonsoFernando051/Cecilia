import type { Metadata } from 'next';
import { SignInScreen } from '../../../features/auth/auth-screens';

export const metadata: Metadata = { title: 'Entrar' };

export default function Page() {
  return <SignInScreen />;
}
