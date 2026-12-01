import { useLocalSearchParams } from 'expo-router';
import { EventFormScreen } from '../../features/events/event-form-screen';

export default function NewEventRoute() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  return <EventFormScreen initialDate={date} />;
}
