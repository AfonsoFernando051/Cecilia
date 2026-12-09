import { useLocalSearchParams } from 'expo-router';
import { ArtistScreen } from '../../features/songs/artist-screen';

export default function ArtistRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ArtistScreen artistId={id} />;
}
