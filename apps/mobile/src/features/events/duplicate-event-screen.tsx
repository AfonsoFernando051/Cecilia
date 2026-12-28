import { ApiError } from '@missa/api-client';
import { duplicateEventValues, useEvent, useEventPermissions, useMessages } from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { useRouter } from 'expo-router';
import { View } from 'react-native';
import { useTheme } from '../../theme/theme';
import { Screen } from '../../ui/screen';
import { ErrorState, LoadingState } from '../../ui/states';
import { Body, Strong } from '../../ui/text';
import { EventForm } from './event-form';

/** Cria outro evento a partir de um que já existe, no mesmo ministério (BR61). */
export function DuplicateEventScreen({ sourceEventId }: { sourceEventId: string }) {
  const t = useMessages();
  const source = useEvent(sourceEventId);
  const permissions = useEventPermissions(source.data?.ministryId);
  const error = source.data ? permissions.error : source.error;
  const retry = source.data ? permissions.retry : () => void source.refetch();
  const ready = source.data && !permissions.isPending;
  return (
    <Screen title={t.events.duplicate.action} eyebrow={permissions.ministryName} back>
      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : !ready ? (
        <LoadingState label={t.events.loading} />
      ) : permissions.canManageEvents ? (
        <DuplicateForm source={source.data} />
      ) : (
        <ErrorState error={new ApiError('forbidden')} />
      )}
    </Screen>
  );
}

function DuplicateForm({ source }: { source: MinistryEvent }) {
  const t = useMessages();
  const router = useRouter();
  const { spacing } = useTheme();
  // O repertório segue os momentos do tipo: só entra num evento do mesmo tipo (RF29).
  const createdPath = ({ id, type }: MinistryEvent) =>
    type === source.type ? `/events/${id}?from=${encodeURIComponent(source.id)}` : `/events/${id}`;
  return (
    <>
      <View style={{ gap: spacing[1] }}>
        <Strong>{t.events.duplicate.copyOf(source.title)}</Strong>
        <Body>{t.events.duplicate.hint}</Body>
        <Body>{t.events.duplicate.typeNotice(t.eventTypes[source.type].toLowerCase())}</Body>
      </View>
      <EventForm
        target={{ kind: 'new', ministryId: source.ministryId }}
        initial={duplicateEventValues(source)}
        submitLabel={t.events.create}
        pendingLabel={t.events.creating}
        onSaved={(created) => router.replace(createdPath(created))}
      />
    </>
  );
}
