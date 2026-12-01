import type { Metadata } from 'next';
import { EventScreen } from '../../../../features/events/event-screen';

export const metadata: Metadata = { title: 'Evento' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventScreen eventId={id} />;
}
