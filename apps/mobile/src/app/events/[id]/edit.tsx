import { useLocalSearchParams } from 'expo-router';
import { EventEditScreen } from '../../../features/events/event-edit-screen';

export default function EditEventRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EventEditScreen eventId={id} />;
}
