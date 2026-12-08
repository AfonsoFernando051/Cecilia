import { ApiError } from '@missa/api-client';
import {
  eventFormValuesOf,
  useEventEditing,
  type EventEditing,
  useMessages,
} from '@missa/app-core';
import { useRouter } from 'expo-router';
import { Button } from '../../ui/button';
import { Screen } from '../../ui/screen';
import { EmptyState, ErrorState, LoadingState } from '../../ui/states';
import { EventForm } from './event-form';

export function EventEditScreen({ eventId }: { eventId: string }) {
  const t = useMessages();
  const editing = useEventEditing(eventId);
  return (
    <Screen
      title={t.events.edit}
      eyebrow={editing.state === 'ready' ? editing.ministryName : undefined}
      back
    >
      <EditContent eventId={eventId} editing={editing} />
    </Screen>
  );
}

function EditContent({ eventId, editing }: { eventId: string; editing: EventEditing }) {
  const t = useMessages();
  const router = useRouter();
  /** Volta à tela do evento, que já está na pilha quando se veio dela. */
  const leave = () => {
    if (router.canGoBack()) router.back();
    else router.replace(`/events/${eventId}`);
  };
  switch (editing.state) {
    case 'loading':
      return <LoadingState label={t.events.loading} />;
    case 'error':
      return <ErrorState error={editing.error} onRetry={editing.retry} />;
    case 'forbidden':
      return <ErrorState error={new ApiError('forbidden')} />;
    case 'cancelled':
      return (
        <EmptyState
          title={t.events.cancelledTitle}
          message={t.events.cancelledMessage}
          action={<Button label={t.events.back} onPress={leave} />}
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
          onSaved={leave}
          onReload={editing.reload}
        />
      );
  }
}
