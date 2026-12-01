import { useLocalSearchParams } from 'expo-router';
import { EventScreen } from '../../features/events/event-screen';

export default function EventRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EventScreen eventId={id} />;
}
