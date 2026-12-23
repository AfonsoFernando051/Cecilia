import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { PlaylistScreen } from '../../../../features/playlists/playlist-screen';

export const metadata: Metadata = { title: t.playlists.title };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlaylistScreen playlistId={id} />;
}
