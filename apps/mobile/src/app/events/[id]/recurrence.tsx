import { useLocalSearchParams } from 'expo-router';
import { RecurrenceChangeScreen } from '../../../features/events/recurrence-change-screen';

export default function RecurrenceChangeRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecurrenceChangeScreen eventId={id} />;
}
