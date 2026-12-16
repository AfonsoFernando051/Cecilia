import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { RecurrenceChangeScreen } from '../../../../../features/events/recurrence-change-screen';

export const metadata: Metadata = { title: t.events.recurrence.change };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <RecurrenceChangeScreen eventId={id} />;
}
