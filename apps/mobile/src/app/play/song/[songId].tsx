import { useLocalSearchParams } from 'expo-router';
import { SongMusicianScreen } from '../../../features/musician/song-musician-screen';

export default function PlaySongRoute() {
  const { songId, version } = useLocalSearchParams<{ songId: string; version?: string }>();
  return <SongMusicianScreen songId={songId} sheet={version} />;
}
