import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { MusicianScreen } from '../../../../features/musician-mode/musician-screen';
import { RequireAccount } from '../../../../features/session/require-session';

export const metadata: Metadata = { title: t.musician.title };

/** Playlist da conta no modo músico (BR33); não colide com `/play/[eventId]`. */
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ playlistId: string }>;
  searchParams: Promise<{ item?: string }>;
}) {
  const [{ playlistId }, { item }] = await Promise.all([params, searchParams]);
  const initialItem = Number.parseInt(item ?? '', 10);
  return (
    <RequireAccount>
      <MusicianScreen
        eventId={playlistId}
        kind="playlist"
        {...(Number.isNaN(initialItem) ? {} : { initialItem })}
      />
    </RequireAccount>
  );
}
