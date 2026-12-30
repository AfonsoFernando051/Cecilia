'use client';

import { useSearchParams } from 'next/navigation';
import { MusicianScreen } from '../musician-mode/musician-screen';
import { MOMENT_SCOPE } from '../musician-mode/play-path';
import { OfflineVocalScreen } from './offline-vocal';
import { OfflineCopiesScreen } from './offline-copies-screen';

export function OfflineEntry() {
  const params = useSearchParams();
  const vocal = params.get('vocal');
  if (vocal !== null) return <OfflineVocalScreen screen={vocal} />;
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
      momentOnly={params.get('scope') === MOMENT_SCOPE}
      {...(Number.isNaN(item) ? {} : { initialItem: item })}
    />
  );
}
