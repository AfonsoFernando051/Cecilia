'use client';

import { useSearchParams } from 'next/navigation';
import { MusicianScreen } from '../musician-mode/musician-screen';
import { OfflineCopiesScreen } from './offline-copies-screen';

export function OfflineEntry() {
  const params = useSearchParams();
  const playlistId = params.get('playlist');
  const eventId = playlistId ?? params.get('event');
  // O item volta no endereço quando a pessoa sai do modo músico para o afinador e retorna.
  const item = Number.parseInt(params.get('item') ?? '', 10);
  if (!eventId) return <OfflineCopiesScreen />;
  return (
    <MusicianScreen
      eventId={eventId}
      kind={playlistId ? 'playlist' : 'event'}
      fromOfflineCopies
      {...(Number.isNaN(item) ? {} : { initialItem: item })}
    />
  );
}
