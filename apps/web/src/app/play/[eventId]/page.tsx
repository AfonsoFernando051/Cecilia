import type { Metadata } from 'next';
import { MusicianScreen } from '../../../features/musician-mode/musician-screen';
import { RequireSession } from '../../../features/session/require-session';

export const metadata: Metadata = { title: 'Modo músico' };

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<{ item?: string }>;
}) {
  const [{ eventId }, { item }] = await Promise.all([params, searchParams]);
  const initialItem = Number.parseInt(item ?? '', 10);
  return (
    <RequireSession>
      <MusicianScreen eventId={eventId} {...(Number.isNaN(initialItem) ? {} : { initialItem })} />
    </RequireSession>
  );
}
