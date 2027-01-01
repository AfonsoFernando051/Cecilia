import { useLocalSearchParams } from 'expo-router';
import { EventFormScreen } from '../../features/events/event-form-screen';

export default function NewEventRoute() {
  const { date, playlist, shared, from, rehearsal } = useLocalSearchParams<{
    date?: string;
    playlist?: string;
    shared?: string;
    from?: string;
    rehearsal?: string;
  }>();
  return (
    <EventFormScreen
      initialDate={date}
      {...(playlist ? { playlistId: playlist } : {})}
      {...(shared ? { sharedCode: shared } : {})}
      {...(from ? { sourceEventId: from } : {})}
      {...(rehearsal ? { rehearsalId: rehearsal } : {})}
    />
  );
}
