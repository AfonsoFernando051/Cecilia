import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { MusicianScreen } from '../../../features/musician-mode/musician-screen';
import { MOMENT_SCOPE } from '../../../features/musician-mode/play-path';
import { RequireSession } from '../../../features/session/require-session';

export const metadata: Metadata = { title: t.musician.title };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ item?: string; itemKey?: string; event?: string; scope?: string }>;
}) {
  const [{ eventId }, { item, itemKey, event, scope }] = await Promise.all([params, searchParams]);
  const initialItem = Number.parseInt(item ?? '', 10);
  return (
    <RequireSession>
      <MusicianScreen
        eventId={eventId}
        {...(event ? { openedFrom: event } : {})}
        {...(Number.isNaN(initialItem) ? {} : { initialItem })}
        {...(itemKey ? { initialItemKey: itemKey } : {})}
        momentOnly={scope === MOMENT_SCOPE}
      />
    </RequireSession>
  );
}
