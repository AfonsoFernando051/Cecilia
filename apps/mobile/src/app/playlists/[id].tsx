import { useLocalSearchParams } from 'expo-router';
import { PlaylistScreen } from '../../features/playlists/playlist-screen';

export default function PlaylistRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PlaylistScreen playlistId={id} />;
}
