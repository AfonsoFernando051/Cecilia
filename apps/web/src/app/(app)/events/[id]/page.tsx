import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { EventScreen } from '../../../../features/events/event-screen';

export const metadata: Metadata = { title: t.events.one };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ playlist?: string; shared?: string; from?: string }>;
}) {
  const [{ id }, { playlist, shared, from }] = await Promise.all([params, searchParams]);
  return (
    <EventScreen
      eventId={id}
      {...(playlist ? { playlistId: playlist } : {})}
      {...(shared ? { sharedCode: shared } : {})}
      {...(from ? { sourceEventId: from } : {})}
    />
  );
}
