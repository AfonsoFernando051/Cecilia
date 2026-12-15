import { useLocalSearchParams } from 'expo-router';
import { EventFormScreen } from '../../features/events/event-form-screen';

export default function NewEventRoute() {
  const { date, playlist, shared } = useLocalSearchParams<{
    date?: string;
    playlist?: string;
    shared?: string;
  }>();
  return (
    <EventFormScreen
      initialDate={date}
      {...(playlist ? { playlistId: playlist } : {})}
      {...(shared ? { sharedCode: shared } : {})}
    />
  );
}
