import { ApiError } from '@missa/api-client';
import { newEventValues, useMessages, usePlaylist } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Screen } from '../../ui/screen';
import { ErrorState } from '../../ui/states';
import { Body, Strong } from '../../ui/text';
import { MinistryScope } from '../ministry/ministry-scope';
import { EventForm } from './event-form';

interface EventFormScreenProps {
  readonly initialDate?: string | undefined;
  /** Playlist cujas músicas entram no repertório do evento recém-criado (BR32). */
  readonly playlistId?: string;
}

export function EventFormScreen({ initialDate, playlistId }: EventFormScreenProps) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  const playlist = usePlaylist(playlistId ?? '');
  const playlistName = playlistId ? playlist.data?.name : undefined;
  // A playlist só entra em evento de lista livre; o ensaio é o ponto de partida mais comum.
  const initial = playlistId
    ? { ...newEventValues(initialDate), type: 'rehearsal' as const }
    : newEventValues(initialDate);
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
          {can('manage_events') ? (
            <EventForm
              key={ministry.ministry.id}
              target={{ kind: 'new', ministryId: ministry.ministry.id }}
              initial={initial}
              submitLabel={t.events.create}
              pendingLabel={t.events.creating}
              onSaved={(created) =>
                router.replace(
                  playlistId
                    ? `/events/${created.id}?playlist=${encodeURIComponent(playlistId)}`
                    : `/events/${created.id}`,
                )
              }
            />
          ) : (
            <ErrorState error={new ApiError('forbidden')} />
          )}
        </Screen>
      )}
    </MinistryScope>
  );
}
