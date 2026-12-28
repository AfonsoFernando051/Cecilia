import { eventInvitationCodeFromFragment } from '@missa/app-core';
import { useLocalSearchParams } from 'expo-router';
import { EventInvitationScreen } from '../features/event-guests/event-invitation-screen';

/** Onde o convite para tocar num evento chega (BR62). */
export default function EventInvitationRoute() {
  const params = useLocalSearchParams<{ '#'?: string }>();
  const fragment = typeof params['#'] === 'string' ? params['#'] : '';
  return <EventInvitationScreen key={fragment} code={eventInvitationCodeFromFragment(fragment)} />;
}
