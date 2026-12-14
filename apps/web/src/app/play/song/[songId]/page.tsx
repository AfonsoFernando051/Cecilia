import { interfaceMessages as t } from '@missa/i18n';
import type { Metadata } from 'next';
import { SongMusicianScreen } from '../../../../features/musician-mode/song-musician-screen';
import { RequireAccount } from '../../../../features/session/require-session';

export const metadata: Metadata = { title: t.musician.title };

/** Música avulsa da Biblioteca no modo músico (BR28); não colide com `/play/[eventId]`. */
export default async function Page({ params }: { params: Promise<{ songId: string }> }) {
  const { songId } = await params;
  return (
    <RequireAccount>
      <SongMusicianScreen songId={songId} />
    </RequireAccount>
  );
}
