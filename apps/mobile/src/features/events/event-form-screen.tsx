import { ApiError } from '@missa/api-client';
import { newEventValues } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Screen } from '../../ui/screen';
import { ErrorState } from '../../ui/states';
import { MinistryScope } from '../ministry/ministry-scope';
import { EventForm } from './event-form';

export function EventFormScreen({ initialDate }: { initialDate?: string }) {
  const router = useRouter();
  return (
    <MinistryScope title="Novo evento" back>
      {({ ministry, can }) => (
        <Screen title="Novo evento" eyebrow={ministry.ministry.name} back>
          {can('manage_events') ? (
            <EventForm
              key={ministry.ministry.id}
              target={{ kind: 'new', ministryId: ministry.ministry.id }}
              initial={newEventValues(initialDate)}
              submitLabel="Criar evento"
              pendingLabel="Criando…"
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
