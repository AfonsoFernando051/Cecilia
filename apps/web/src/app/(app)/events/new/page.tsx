import type { Metadata } from 'next';
import { EventFormScreen } from '../../../../features/events/event-form-screen';

export const metadata: Metadata = { title: 'Novo evento' };

export default async function Page({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const { date } = await searchParams;
  return <EventFormScreen {...(date ? { initialDate: date } : {})} />;
}
