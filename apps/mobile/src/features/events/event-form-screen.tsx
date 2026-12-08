import { ApiError } from '@missa/api-client';
import { newEventValues, useMessages } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/screen';
import { ErrorState } from '../../ui/states';
import { MinistryScope } from '../ministry/ministry-scope';
import { EventForm } from './event-form';

export function EventFormScreen({ initialDate }: { initialDate?: string }) {
  const t = useMessages();
  const router = useRouter();
  return (
    <MinistryScope title={t.events.new} back>
      {({ ministry, can }) => (
        <Screen title={t.events.new} eyebrow={ministry.ministry.name} back>
          {can('manage_events') ? (
            <EventForm
              key={ministry.ministry.id}
              target={{ kind: 'new', ministryId: ministry.ministry.id }}
              initial={newEventValues(initialDate)}
              submitLabel={t.events.create}
              pendingLabel={t.events.creating}
              onSaved={(created) => router.replace(`/events/${created.id}`)}
            />
          ) : (
            <ErrorState error={new ApiError('forbidden')} />
          )}
        </Screen>
      )}
    </MinistryScope>
  );
}
