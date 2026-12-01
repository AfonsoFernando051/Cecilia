import { ApiError } from '@missa/api-client';
import { eventFormValuesOf, useEventEditing, type EventEditing } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { EventForm } from './event-form';

export function EventEditScreen({ eventId }: { eventId: string }) {
  const editing = useEventEditing(eventId);
  return (
    <Screen
      title="Editar evento"
      eyebrow={editing.state === 'ready' ? editing.ministryName : undefined}
      back
    >
      <EditContent eventId={eventId} editing={editing} />
    </Screen>
  );
}

function EditContent({ eventId, editing }: { eventId: string; editing: EventEditing }) {
  const router = useRouter();
  /** Volta à tela do evento, que já está na pilha quando se veio dela. */
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace(`/events/${eventId}`);
  };
  switch (editing.state) {
    case 'loading':
      return <LoadingState label="Carregando evento" />;
    case 'error':
      return <ErrorState error={editing.error} onRetry={editing.retry} />;
    case 'forbidden':
      return <ErrorState error={new ApiError('forbidden')} />;
    case 'cancelled':
      return (
        <EmptyState
          title="Evento cancelado"
          message="Eventos cancelados não podem ser editados."
          action={<Button label="Voltar ao evento" onPress={leave} />}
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
          onSaved={leave}
          onReload={editing.reload}
        />
      );
  }
}
