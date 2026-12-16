import {
  formatEventHours,
  useEventDateParts,
  useFormatEventDate,
  useMessages,
} from '@missa/app-core';
import { type MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Pressable, View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Ribbon } from '../../ui/ribbon';
import { Heading, Muted, Strong } from '../../ui/text';
import { CalendarPage, type CalendarTone } from './calendar-page';

/** "Domingo, 6 de dezembro, 10:00, Missa". */
export function useDescribeEvent() {
  const t = useMessages();
  const formatDate = useFormatEventDate();
  return (event: MinistryEvent) =>
    `${formatDate(event.startsAt, event.timezone, event.endDate)}, ${formatEventHours(event.startsAt, event.timezone, event.endTime, t)}, ${t.eventTypes[event.type]}`;
}

interface EventRowProps {
  readonly event: MinistryEvent;
  readonly tone: CalendarTone;
}

/** Evento como linha de lista: a folhinha, o título, o cancelamento e a fita do que é agora. */
export function EventRow({ event, tone }: EventRowProps) {
  const t = useMessages();
  const router = useRouter();
  const describeEvent = useDescribeEvent();
  const dateParts = useEventDateParts();
  const { colors, spacing, radius, touchTarget } = useTheme();
  const cancelled = event.status === 'cancelled';
  const now = tone === 'now';
  const faded = cancelled || tone === 'past';
  // Sobre o tom da paleta, o texto secundário perderia contraste.
  const tint = now ? { color: colors.secondaryForeground } : undefined;
  const label = [
    event.title,
    describeEvent(event),
    event.location,
    cancelled && t.eventStatuses.cancelled,
    now && t.events.inProgress,
  ];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label.filter(Boolean).join(', ')}
      onPress={() => router.push(`/events/${event.id}`)}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing[3],
        minHeight: touchTarget + spacing[4],
        padding: spacing[3],
        paddingRight: now ? spacing[8] : spacing[3],
        borderWidth: now ? 2 : 1,
        borderColor: now ? colors.primary : colors.border,
        borderRadius: radius.xl,
        backgroundColor: now ? colors.secondary : pressed ? colors.accent : colors.card,
        opacity: now && pressed ? 0.85 : 1,
      })}
    >
      <CalendarPage
        date={dateParts(event.startsAt, event.timezone, event.endDate)}
        size="row"
        tone={cancelled ? 'past' : tone}
      />
      <View style={{ flex: 1, gap: spacing[1] }}>
        <Strong
          style={[
            tint,
            faded && { color: colors.mutedForeground },
            cancelled && { textDecorationLine: 'line-through' },
          ]}
        >
          {event.title}
        </Strong>
        <Muted style={tint}>
          {formatEventHours(event.startsAt, event.timezone, event.endTime, t)} ·{' '}
          {t.eventTypes[event.type]} · {event.location}
        </Muted>
        {cancelled && (
          <Muted style={{ color: colors.destructive }}>{t.eventStatuses.cancelled}</Muted>
        )}
      </View>
      <ChevronRight
        size={20}
        strokeWidth={1.75}
        color={now ? colors.secondaryForeground : colors.mutedForeground}
      />
      {now && <Ribbon size="row" right={spacing[3]} />}
    </Pressable>
  );
}

/** Uma lista toda num momento, ou cada evento no seu, como os dias do calendário. */
type ListTone = CalendarTone | ((event: MinistryEvent) => CalendarTone);

export function EventList({
  events,
  tone = 'next',
}: {
  events: readonly MinistryEvent[];
  tone?: ListTone;
}) {
  const { spacing } = useTheme();
  const toneOf = typeof tone === 'function' ? tone : () => tone;
  return (
    <View style={{ gap: spacing[2] }}>
      {events.map((event) => (
        <EventRow key={event.id} event={event} tone={toneOf(event)} />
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
      <EventList events={events} tone="now" />
    </>
  );
}
