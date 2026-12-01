import type { Metadata } from 'next';
import { SongScreen } from '../../../../features/catalog/song-screen';

export const metadata: Metadata = { title: 'Música' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SongScreen songId={id} />;
}
