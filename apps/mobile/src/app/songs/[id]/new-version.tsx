import { useLocalSearchParams } from 'expo-router';
import { NewVersionScreen } from '../../../features/chord-editor/new-version-screen';

export default function NewVersionRoute() {
  const { id, version } = useLocalSearchParams<{ id: string; version?: string }>();
  return <NewVersionScreen songId={id} sheet={version} />;
}
