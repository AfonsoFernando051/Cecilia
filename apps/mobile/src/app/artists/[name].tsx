import { useLocalSearchParams } from 'expo-router';
import { ArtistScreen } from '../../features/songs/artist-screen';

export default function ArtistRoute() {
  const { name } = useLocalSearchParams<{ name: string }>();
  return <ArtistScreen name={name} />;
}
