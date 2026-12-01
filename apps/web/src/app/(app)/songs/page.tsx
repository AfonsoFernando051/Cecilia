import type { Metadata } from 'next';
import { LibraryScreen } from '../../../features/catalog/library-screen';

export const metadata: Metadata = { title: 'Biblioteca' };

export default function Page() {
  return <LibraryScreen />;
}
