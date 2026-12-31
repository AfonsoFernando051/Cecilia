import { useLocalSearchParams } from 'expo-router';
import { MusicianScreen } from '../../features/musician/musician-screen';

export default function PlayRoute() {
  const { eventId, item, itemKey, scope } = useLocalSearchParams<{
    eventId: string;
    item?: string;
    itemKey?: string;
    scope?: string;
  }>();
  const initialItem = Number.parseInt(item ?? '', 10);
  return (
    <MusicianScreen
      eventId={eventId}
      {...(Number.isNaN(initialItem) ? {} : { initialItem })}
      {...(itemKey ? { initialItemKey: itemKey } : {})}
      momentOnly={scope === 'moment'}
    />
  );
}
