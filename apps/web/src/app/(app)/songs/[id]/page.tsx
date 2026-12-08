import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { SongScreen } from '../../../../features/catalog/song-screen';

export const metadata: Metadata = { title: t.song.title };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SongScreen songId={id} />;
}
