'use client';

import { newEventValues, useMessages, usePlaylist, useSharedSetlist } from '@missa/app-core';
import { ApiError } from '@missa/api-client';
import { useRouter } from 'next/navigation';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { MinistryScope } from '../ministries/ministry-scope';
import { DuplicateEventScreen } from './duplicate-event-screen';
import { EventForm } from './event-form';
import { PreparedEventScreen } from './rehearsal-conversion-screen';

interface EventFormScreenProps {
  readonly initialDate?: string;
  /** Playlist cujas músicas entram no repertório do evento recém-criado (BR34). */
  readonly playlistId?: string;
  /** Link de repertório que o evento recém-criado copia, do mesmo tipo (BR40). */
  readonly sharedCode?: string;
  /** Evento a duplicar: preenche o formulário e leva o repertório (BR61). */
  readonly sourceEventId?: string;
  /** Ensaio que prepara o evento: dá o tipo, os dados e o repertório, e não muda (BR77). */
  readonly rehearsalId?: string;
}

export function EventFormScreen({ sourceEventId, rehearsalId, ...start }: EventFormScreenProps) {
  if (rehearsalId) return <PreparedEventScreen rehearsalId={rehearsalId} />;
  return sourceEventId ? (
    <DuplicateEventScreen sourceEventId={sourceEventId} />
  ) : (
    <NewEventScreen {...start} />
  );
}

function NewEventScreen({
  initialDate,
  playlistId,
  sharedCode,
}: Omit<EventFormScreenProps, 'sourceEventId' | 'rehearsalId'>) {
  const t = useMessages();
  const router = useRouter();
  const playlist = usePlaylist(playlistId ?? '');
  const shared = useSharedSetlist(sharedCode ?? '');
  const playlistName = playlistId ? playlist.data?.name : undefined;
  const sharedEvent = sharedCode ? shared.data?.event : undefined;
  if (sharedCode && shared.isPending) return <LoadingState label={t.sharedSetlist.opening} />;
  // A playlist só entra em evento de lista livre; o ensaio é o ponto de partida mais comum.
  // O repertório compartilhado só entra num evento do mesmo tipo, e o nome sugere o de lá.
  const initial = sharedEvent
    ? { ...newEventValues(initialDate), type: sharedEvent.type, title: sharedEvent.title }
    : playlistId
      ? { ...newEventValues(initialDate), type: 'rehearsal' as const }
      : newEventValues(initialDate);
  const createdPath = (id: string) =>
    sharedEvent && sharedCode
      ? `/events/${id}?shared=${encodeURIComponent(sharedCode)}`
      : playlistId
        ? `/events/${id}?playlist=${encodeURIComponent(playlistId)}`
        : `/events/${id}`;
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
            {sharedEvent && (
              <div className="notice mb-4">
                <p className="font-semibold">
                  {t.sharedSetlist.eventForm.fromShared(sharedEvent.title)}
                </p>
                <p>{t.sharedSetlist.eventForm.hint}</p>
                <p>
                  {t.sharedSetlist.eventForm.typeNotice(
                    t.eventTypes[sharedEvent.type].toLowerCase(),
                  )}
                </p>
              </div>
            )}
            {sharedCode && shared.isError && <ErrorState error={shared.error} />}
            <EventForm
              key={ministry.ministry.id}
              target={{ kind: 'new', ministryId: ministry.ministry.id }}
              initial={initial}
              submitLabel={t.events.create}
              pendingLabel={t.events.creating}
              onSaved={(created) => router.push(createdPath(created.id))}
            />
          </>
        ) : (
          <ErrorState error={new ApiError('forbidden')} />
        )
      }
    </MinistryScope>
  );
}
