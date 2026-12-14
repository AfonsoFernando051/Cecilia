import { useLocalSearchParams } from 'expo-router';
import { EventScreen } from '../../features/events/event-screen';

export default function EventRoute() {
  const { id, playlist } = useLocalSearchParams<{ id: string; playlist?: string }>();
  return <EventScreen eventId={id} {...(playlist ? { playlistId: playlist } : {})} />;
}
