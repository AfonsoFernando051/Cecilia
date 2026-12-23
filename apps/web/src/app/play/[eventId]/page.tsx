import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { MusicianScreen } from '../../../features/musician-mode/musician-screen';
import { RequireSession } from '../../../features/session/require-session';

export const metadata: Metadata = { title: t.musician.title };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ item?: string; itemKey?: string; event?: string }>;
}) {
  const [{ eventId }, { item, itemKey, event }] = await Promise.all([params, searchParams]);
  const initialItem = Number.parseInt(item ?? '', 10);
  return (
    <RequireSession>
      <MusicianScreen
        eventId={eventId}
        {...(event ? { openedFrom: event } : {})}
        {...(Number.isNaN(initialItem) ? {} : { initialItem })}
        {...(itemKey ? { initialItemKey: itemKey } : {})}
      />
    </RequireSession>
  );
}
