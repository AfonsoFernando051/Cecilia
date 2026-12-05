import { useLocalSearchParams } from 'expo-router';
import { ModerationCaseScreen } from '../../features/moderation/moderation-case-screen';

export default function ModerationCaseRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ModerationCaseScreen songId={id} />;
}
