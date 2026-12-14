import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { PlaylistsScreen } from '../../../features/playlists/playlists-screen';

export const metadata: Metadata = { title: t.playlists.title };

export default function Page() {
  return <PlaylistsScreen />;
}
