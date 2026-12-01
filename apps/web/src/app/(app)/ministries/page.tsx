import type { Metadata } from 'next';
import { MinistriesScreen } from '../../../features/ministries/ministries-screen';

export const metadata: Metadata = { title: 'Ministérios' };

export default function Page() {
  return <MinistriesScreen />;
}
