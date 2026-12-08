import { formatEventHours, useFormatEventDate, useMessages } from '@missa/app-core';
import { type MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { ListRow } from '../../ui/panel';
import { Heading } from '../../ui/text';

/** "Domingo, 6 de dezembro, 10:00, Missa". */
export function useDescribeEvent() {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  return (event: MinistryEvent) =>
    `${formatDate(event.startsAt, event.timezone, event.endDate)}, ${formatEventHours(event.startsAt, event.timezone, event.endTime, t)}, ${t.eventTypes[event.type]}`;
}

export function EventList({
  events,
  inProgress,
}: {
  events: readonly MinistryEvent[];
  inProgress?: boolean;
}) {
  const t = useMessages();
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
          {...(event.status === 'cancelled' ? { status: t.eventStatuses.cancelled } : {})}
          {...(inProgress ? { highlight: t.events.inProgress } : {})}
          onPress={() => router.push(`/events/${event.id}`)}
        />
      ))}
    </View>
  );
}

/** O que está acontecendo agora, destacado com a cor da paleta escolhida (BR18). */
export function InProgressEvents({ events }: { events: readonly MinistryEvent[] }) {
  const t = useMessages();
  const { colors } = useTheme();
  if (events.length === 0) return null;
  return (
    <>
      <Heading style={{ color: colors.primary }}>{t.events.inProgress}</Heading>
      <EventList events={events} inProgress />
    </>
  );
}
