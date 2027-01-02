import { useLocalSearchParams } from 'expo-router';
import { ConvertRehearsalScreen } from '../../../features/events/rehearsal-conversion-screen';

export default function ConvertRehearsalRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ConvertRehearsalScreen eventId={id} />;
}
