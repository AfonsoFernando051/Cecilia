import { useLocalSearchParams } from 'expo-router';
import { EventScreen } from '../../features/events/event-screen';

export default function EventRoute() {
  const { id, playlist, shared } = useLocalSearchParams<{
    id: string;
    playlist?: string;
    shared?: string;
  }>();
  return (
    <EventScreen
      eventId={id}
      {...(playlist ? { playlistId: playlist } : {})}
      {...(shared ? { sharedCode: shared } : {})}
    />
  );
}
