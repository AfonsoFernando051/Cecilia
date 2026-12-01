import type { Metadata } from 'next';
import { NewVersionScreen } from '../../../../../features/chord-editor/new-version-screen';

export const metadata: Metadata = { title: 'Nova versão' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NewVersionScreen songId={id} />;
}
