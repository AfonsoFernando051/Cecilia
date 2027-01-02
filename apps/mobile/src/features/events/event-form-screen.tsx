import { ApiError } from '@missa/api-client';
import { newEventValues, useMessages, usePlaylist, useSharedSetlist } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Strong } from '../../ui/text';
import { MinistryScope } from '../ministry/ministry-scope';
import { DuplicateEventScreen } from './duplicate-event-screen';
import { EventForm } from './event-form';
import { PreparedEventScreen } from './rehearsal-conversion-screen';

interface EventFormScreenProps {
  readonly initialDate?: string | undefined;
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
  const { spacing } = useTheme();
  const playlist = usePlaylist(playlistId ?? '');
  const shared = useSharedSetlist(sharedCode ?? '');
  const playlistName = playlistId ? playlist.data?.name : undefined;
  const sharedEvent = sharedCode ? shared.data?.event : undefined;
  if (sharedCode && shared.isPending) {
    return (
      <Screen title={t.events.new} back>
        <LoadingState label={t.sharedSetlist.opening} />
      </Screen>
    );
  }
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
    <MinistryScope title={t.events.new} back>
      {({ ministry, can }) => (
        <Screen title={t.events.new} eyebrow={ministry.ministry.name} back>
          {can('manage_events') && playlistName && (
            <View style={{ gap: spacing[1] }}>
              <Strong>{t.playlists.eventForm.fromPlaylist(playlistName)}</Strong>
              <Body>{t.playlists.eventForm.hint}</Body>
            </View>
          )}
          {can('manage_events') && sharedEvent && (
            <View style={{ gap: spacing[1] }}>
              <Strong>{t.sharedSetlist.eventForm.fromShared(sharedEvent.title)}</Strong>
              <Body>{t.sharedSetlist.eventForm.hint}</Body>
              <Body>
                {t.sharedSetlist.eventForm.typeNotice(t.eventTypes[sharedEvent.type].toLowerCase())}
              </Body>
            </View>
          )}
          {sharedCode && shared.isError && <ErrorState error={shared.error} />}
          {can('manage_events') ? (
            <EventForm
              key={ministry.ministry.id}
              target={{ kind: 'new', ministryId: ministry.ministry.id }}
              initial={initial}
              submitLabel={t.events.create}
              pendingLabel={t.events.creating}
              onSaved={(created) => router.replace(createdPath(created.id))}
            />
          ) : (
            <ErrorState error={new ApiError('forbidden')} />
          )}
        </Screen>
      )}
    </MinistryScope>
  );
}
