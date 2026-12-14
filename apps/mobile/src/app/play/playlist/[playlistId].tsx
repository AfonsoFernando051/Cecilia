import { useLocalSearchParams } from 'expo-router';
import { MusicianScreen } from '../../../features/musician/musician-screen';

/** Playlist da conta no modo músico (BR33). */
export default function PlayPlaylistRoute() {
  const { playlistId, item } = useLocalSearchParams<{ playlistId: string; item?: string }>();
  const initialItem = Number.parseInt(item ?? '', 10);
  return (
    <MusicianScreen
      eventId={playlistId}
      kind="playlist"
      {...(Number.isNaN(initialItem) ? {} : { initialItem })}
    />
  );
}
