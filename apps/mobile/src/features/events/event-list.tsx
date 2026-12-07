import { formatEventTime, useFormatEventDate } from '@missa/app-core';
import { eventStatusLabels, eventTypeLabels, type MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { ListRow } from '../../ui/panel';

/** "Domingo, 6 de dezembro, 10:00, Missa". */
export function useDescribeEvent() {
  const formatDate = useFormatEventDate();
  return (event: MinistryEvent) =>
    `${formatDate(event.startsAt, event.timezone, event.endDate)}, ${formatEventTime(event.startsAt, event.timezone)}, ${eventTypeLabels[event.type]}`;
}

export function EventList({ events }: { events: readonly MinistryEvent[] }) {
  const router = useRouter();
  const describeEvent = useDescribeEvent();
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
