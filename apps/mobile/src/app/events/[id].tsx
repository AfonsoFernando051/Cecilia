import { useLocalSearchParams } from 'expo-router';
import { EventScreen } from '../../features/events/event-screen';

export default function EventRoute() {
  const { id, playlist, shared, from } = useLocalSearchParams<{
    id: string;
    playlist?: string;
    shared?: string;
    from?: string;
  }>();
  return (
    <EventScreen
      eventId={id}
      {...(playlist ? { playlistId: playlist } : {})}
      {...(shared ? { sharedCode: shared } : {})}
      {...(from ? { sourceEventId: from } : {})}
    />
  );
}
