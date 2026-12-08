import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { EventsScreen } from '../../../features/events/events-screen';

export const metadata: Metadata = { title: t.navigation.events };

export default function Page() {
  return <EventsScreen />;
}
