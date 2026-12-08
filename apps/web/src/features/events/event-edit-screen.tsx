'use client';

import {
  eventFormValuesOf,
  useEventEditing,
  type EventEditing,
  useMessages,
} from '@missa/app-core';
import { ApiError } from '@missa/api-client';
import { useRouter } from 'next/navigation';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { EventForm } from './event-form';

export function EventEditScreen({ eventId }: { eventId: string }) {
  const t = useMessages();
  const editing = useEventEditing(eventId);
  if (editing.state === 'loading') return <LoadingState label={t.events.loading} />;
  return (
    <>
      <PageHeader
        eyebrow={editing.state === 'ready' ? editing.ministryName : undefined}
        title={t.events.edit}
      />
      <EditContent eventId={eventId} editing={editing} />
    </>
  );
}

type Settled = Exclude<EventEditing, { state: 'loading' }>;

function EditContent({ eventId, editing }: { eventId: string; editing: Settled }) {
  const t = useMessages();
  const router = useRouter();
  const back = `/events/${eventId}`;
  switch (editing.state) {
    case 'error':
      return <ErrorState error={editing.error} onRetry={editing.retry} />;
    case 'forbidden':
      return <ErrorState error={new ApiError('forbidden')} />;
    case 'cancelled':
      return (
        <EmptyState
          title={t.events.cancelledTitle}
          message={t.events.cancelledMessage}
          action={<ButtonLink href={back}>{t.events.back}</ButtonLink>}
        />
      );
    case 'ready':
      return (
        <EventForm
          // Recarregar traz outra versão e reinicia o formulário.
          key={editing.event.version}
          target={{ kind: 'existing', event: editing.event }}
          initial={eventFormValuesOf(editing.event)}
          submitLabel={t.events.saveChanges}
          pendingLabel={t.common.saving}
          onSaved={() => router.replace(back)}
          onReload={editing.reload}
          secondaryAction={
            <ButtonLink variant="outline" href={back}>
              {t.events.discardChanges}
            </ButtonLink>
          }
        />
      );
  }
}
