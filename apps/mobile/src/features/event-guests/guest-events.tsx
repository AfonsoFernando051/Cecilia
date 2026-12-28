import { useClock, useMessages, type useGuestEvents } from '@missa/app-core';
import { eventPhase, type EventPhase, type MinistryEvent } from '@missa/domain';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Heading } from '../../ui/text';
import { EventList } from '../events/event-list';

const TONES = { 'in-progress': 'now', upcoming: 'next', past: 'past' } as const;

/** Os eventos em que a pessoa toca como convidada, de qualquer ministério (BR62). */
export function GuestEvents({
  guest,
  shows,
}: {
  readonly guest: ReturnType<typeof useGuestEvents>;
  /** Quais mostrar: o Início deixa de fora os que já passaram. */
  readonly shows: (event: MinistryEvent, phase: EventPhase) => boolean;
}) {
  const t = useMessages();
  const now = useClock()();
  const { spacing } = useTheme();
  const events = guest.events.filter((event) => shows(event, eventPhase(event, now)));
  if (events.length === 0) return null;
  return (
    <View testID="guest-events" style={{ gap: spacing[3] }}>
      <Heading>{t.eventInvite.asGuest}</Heading>
      <EventList
        events={events}
        tone={(event) => TONES[eventPhase(event, now)]}
        noteOf={(event) => {
          const host = guest.hostOf(event.id);
          return host && t.eventInvite.hostedBy(host.name);
        }}
      />
    </View>
  );
}
