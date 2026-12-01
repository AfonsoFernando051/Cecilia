import { useLocalSearchParams } from 'expo-router';
import { SongScreen } from '../../features/songs/song-screen';

export default function SongRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <SongScreen songId={id} />;
}
