'use client';

import { useSearchParams } from 'next/navigation';
import { MusicianScreen } from '../musician-mode/musician-screen';
import { OfflineCopiesScreen } from './offline-copies-screen';

export function OfflineEntry() {
  const eventId = useSearchParams().get('event');
  return eventId ? <MusicianScreen eventId={eventId} fromOfflineCopies /> : <OfflineCopiesScreen />;
}
