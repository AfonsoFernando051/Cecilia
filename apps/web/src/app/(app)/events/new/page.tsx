import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { EventFormScreen } from '../../../../features/events/event-form-screen';

export const metadata: Metadata = { title: t.events.new };

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; playlist?: string; shared?: string; from?: string }>;
}) {
  const { date, playlist, shared, from } = await searchParams;
  return (
    <EventFormScreen
      {...(date ? { initialDate: date } : {})}
      {...(playlist ? { playlistId: playlist } : {})}
      {...(shared ? { sharedCode: shared } : {})}
      {...(from ? { sourceEventId: from } : {})}
    />
  );
}
