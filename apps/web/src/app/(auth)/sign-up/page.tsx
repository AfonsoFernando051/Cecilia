import type { Metadata } from 'next';
import { SignUpScreen } from '../../../features/auth/auth-screens';

export const metadata: Metadata = { title: 'Criar conta' };

export default function Page() {
  return <SignUpScreen />;
}
