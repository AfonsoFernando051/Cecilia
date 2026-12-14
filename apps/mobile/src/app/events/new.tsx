import { useLocalSearchParams } from 'expo-router';
import { EventFormScreen } from '../../features/events/event-form-screen';

export default function NewEventRoute() {
  const { date, playlist } = useLocalSearchParams<{ date?: string; playlist?: string }>();
  return <EventFormScreen initialDate={date} {...(playlist ? { playlistId: playlist } : {})} />;
}
