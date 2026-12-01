import { useLocalSearchParams } from 'expo-router';
import { MusicianScreen } from '../../features/musician/musician-screen';

export default function PlayRoute() {
  const { eventId, item } = useLocalSearchParams<{ eventId: string; item?: string }>();
  const initialItem = Number.parseInt(item ?? '', 10);
  return (
    <MusicianScreen eventId={eventId} {...(Number.isNaN(initialItem) ? {} : { initialItem })} />
  );
}
