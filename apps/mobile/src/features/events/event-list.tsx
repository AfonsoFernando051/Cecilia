import { formatEventHours, useFormatEventDate } from '@missa/app-core';
import { eventStatusLabels, eventTypeLabels, type MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { ListRow } from '../../ui/panel';
import { Heading } from '../../ui/text';

/** "Domingo, 6 de dezembro, 10:00, Missa". */
export function useDescribeEvent() {
  const formatDate = useFormatEventDate();
  return (event: MinistryEvent) =>
    `${formatDate(event.startsAt, event.timezone, event.endDate)}, ${formatEventHours(event.startsAt, event.timezone, event.endTime)}, ${eventTypeLabels[event.type]}`;
}

const IN_PROGRESS = 'Em andamento';

export function EventList({
  events,
  inProgress,
}: {
  events: readonly MinistryEvent[];
  inProgress?: boolean;
}) {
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
          {...(inProgress ? { highlight: IN_PROGRESS } : {})}
          onPress={() => router.push(`/events/${event.id}`)}
        />
      ))}
    </View>
  );
}

/** O que está acontecendo agora, destacado com a cor da paleta escolhida (BR18). */
export function InProgressEvents({ events }: { events: readonly MinistryEvent[] }) {
  const { colors } = useTheme();
  if (events.length === 0) return null;
  return (
    <>
      <Heading style={{ color: colors.primary }}>{IN_PROGRESS}</Heading>
      <EventList events={events} inProgress />
    </>
  );
}
