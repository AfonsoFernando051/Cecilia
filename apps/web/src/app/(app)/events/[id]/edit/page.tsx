import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { EventEditScreen } from '../../../../../features/events/event-edit-screen';

export const metadata: Metadata = { title: t.events.edit };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventEditScreen eventId={id} />;
}
