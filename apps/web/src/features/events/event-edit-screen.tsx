'use client';

import { eventFormValuesOf, useEventEditing, type EventEditing } from '@missa/app-core';
import { ApiError } from '@missa/api-client';
import { useRouter } from 'next/navigation';
import { PageHeader } from '../../components/page-header';
import { EmptyState, ErrorState, LoadingState } from '../../components/states';
import { ButtonLink } from '../../components/ui/button';
import { EventForm } from './event-form';

export function EventEditScreen({ eventId }: { eventId: string }) {
  const editing = useEventEditing(eventId);
  if (editing.state === 'loading') return <LoadingState label="Carregando evento" />;
  return (
    <>
      <PageHeader
        eyebrow={editing.state === 'ready' ? editing.ministryName : undefined}
        title="Editar evento"
      />
      <EditContent eventId={eventId} editing={editing} />
    </>
  );
}

type Settled = Exclude<EventEditing, { state: 'loading' }>;

function EditContent({ eventId, editing }: { eventId: string; editing: Settled }) {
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
          title="Evento cancelado"
          message="Eventos cancelados não podem ser editados."
          action={<ButtonLink href={back}>Voltar ao evento</ButtonLink>}
        />
      );
    case 'ready':
      return (
        <EventForm
          // Recarregar traz outra versão e reinicia o formulário.
          key={editing.event.version}
          target={{ kind: 'existing', event: editing.event }}
          initial={eventFormValuesOf(editing.event)}
          submitLabel="Salvar alterações"
          pendingLabel="Salvando…"
          onSaved={() => router.replace(back)}
          onReload={editing.reload}
          secondaryAction={
            <ButtonLink variant="outline" href={back}>
              Descartar alterações
            </ButtonLink>
          }
        />
      );
  }
}
