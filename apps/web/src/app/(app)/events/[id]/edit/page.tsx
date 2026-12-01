import type { Metadata } from 'next';
import { EventEditScreen } from '../../../../../features/events/event-edit-screen';

export const metadata: Metadata = { title: 'Editar evento' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventEditScreen eventId={id} />;
}
