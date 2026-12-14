'use client';

import { newEventValues, useMessages, usePlaylist } from '@missa/app-core';
import { ApiError } from '@missa/api-client';
import { useRouter } from 'next/navigation';
import { PageHeader } from '../../components/page-header';
import { ErrorState } from '../../components/states';
import { MinistryScope } from '../ministries/ministry-scope';
import { EventForm } from './event-form';

interface EventFormScreenProps {
  readonly initialDate?: string;
  /** Playlist cujas músicas entram no repertório do evento recém-criado (BR32). */
  readonly playlistId?: string;
}

export function EventFormScreen({ initialDate, playlistId }: EventFormScreenProps) {
  const t = useMessages();
  const router = useRouter();
  const playlist = usePlaylist(playlistId ?? '');
  const playlistName = playlistId ? playlist.data?.name : undefined;
  // A playlist só entra em evento de lista livre; o ensaio é o ponto de partida mais comum.
  const initial = playlistId
    ? { ...newEventValues(initialDate), type: 'rehearsal' as const }
    : newEventValues(initialDate);
  return (
    <MinistryScope>
      {({ ministry, can }) =>
        can('manage_events') ? (
          <>
            <PageHeader eyebrow={ministry.ministry.name} title={t.events.new} />
            {playlistName && (
              <div className="notice mb-4">
                <p className="font-semibold">{t.playlists.eventForm.fromPlaylist(playlistName)}</p>
                <p>{t.playlists.eventForm.hint}</p>
              </div>
            )}
            <EventForm
              key={ministry.ministry.id}
              target={{ kind: 'new', ministryId: ministry.ministry.id }}
              initial={initial}
              submitLabel={t.events.create}
              pendingLabel={t.events.creating}
              onSaved={(created) =>
                router.push(
                  playlistId
                    ? `/events/${created.id}?playlist=${encodeURIComponent(playlistId)}`
                    : `/events/${created.id}`,
                )
              }
            />
          </>
        ) : (
          <ErrorState error={new ApiError('forbidden')} />
        )
      }
    </MinistryScope>
  );
}
