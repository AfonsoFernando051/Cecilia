'use client';

import { newEventValues, useMessages } from '@missa/app-core';
import { ApiError } from '@missa/api-client';
import { useRouter } from 'next/navigation';
import { PageHeader } from '../../components/page-header';
import { ErrorState } from '../../components/states';
import { MinistryScope } from '../ministries/ministry-scope';
import { EventForm } from './event-form';

export function EventFormScreen({ initialDate }: { initialDate?: string }) {
  const t = useMessages();
  const router = useRouter();
  return (
    <MinistryScope>
      {({ ministry, can }) =>
        can('manage_events') ? (
          <>
            <PageHeader eyebrow={ministry.ministry.name} title={t.events.new} />
            <EventForm
              key={ministry.ministry.id}
              target={{ kind: 'new', ministryId: ministry.ministry.id }}
              initial={newEventValues(initialDate)}
              submitLabel={t.events.create}
              pendingLabel={t.events.creating}
              onSaved={(created) => router.push(`/events/${created.id}`)}
            />
          </>
        ) : (
          <ErrorState error={new ApiError('forbidden')} />
        )
      }
    </MinistryScope>
  );
}
