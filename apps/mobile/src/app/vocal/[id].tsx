import { isWarmupId } from '@missa/domain';
import { useLocalSearchParams } from 'expo-router';
import { NotFoundScreen } from '../../features/not-found/not-found-screen';
import { VocalPlayer } from '../../features/vocal/vocal-player';

export default function VocalRoute() {
  const { id, event } = useLocalSearchParams<{ id: string; event?: string }>();
  if (!isWarmupId(id)) return <NotFoundScreen />;
  return <VocalPlayer id={id} eventId={event} />;
}
