import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { CalendarScreen } from '../../../features/calendar/calendar-screen';

export const metadata: Metadata = { title: t.navigation.calendar };

export default function Page() {
  return <CalendarScreen />;
}
