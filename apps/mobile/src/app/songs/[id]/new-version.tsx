import { useLocalSearchParams } from 'expo-router';
import { NewVersionScreen } from '../../../features/chord-editor/new-version-screen';

export default function NewVersionRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <NewVersionScreen songId={id} />;
}
