import { useLocalSearchParams } from 'expo-router';
import { SongMusicianScreen } from '../../../features/musician/song-musician-screen';

export default function PlaySongRoute() {
  const { songId, view } = useLocalSearchParams<{ songId: string; view?: string }>();
  return <SongMusicianScreen songId={songId} view={view} />;
}
