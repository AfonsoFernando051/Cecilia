import type { Metadata } from 'next';
import { RecoverScreen } from '../../../features/auth/auth-screens';

export const metadata: Metadata = { title: 'Recuperar senha' };

export default function Page() {
  return <RecoverScreen />;
}
