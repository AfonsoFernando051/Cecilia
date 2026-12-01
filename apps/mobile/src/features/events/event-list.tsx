import { formatEventDate, formatEventTime } from '@missa/app-core';
import { eventStatusLabels, eventTypeLabels, type MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { ListRow } from '../../ui/panel';

export const describeEvent = (event: MinistryEvent) =>
  `${formatEventDate(event.startsAt, event.timezone)}, ${formatEventTime(event.startsAt, event.timezone)}, ${eventTypeLabels[event.type]}`;

export function EventList({ events }: { events: readonly MinistryEvent[] }) {
  const router = useRouter();
  const { spacing } = useTheme();
  return (
    <View style={{ gap: spacing[2] }}>
      {events.map((event) => (
        <ListRow
          key={event.id}
          title={event.title}
          subtitle={describeEvent(event)}
          {...(event.status === 'cancelled' ? { status: eventStatusLabels.cancelled } : {})}
          onPress={() => router.push(`/events/${event.id}`)}
        />
      ))}
    </View>
  );
}
