import { useLeaveEvent, useMessages } from '@missa/app-core';
import { useRouter } from 'expo-router';
import { ConfirmButton } from '../../ui/confirm-dialog';
import { ErrorState } from '../../ui/states';

/** O convidado sai do evento por conta própria (BR62). */
export function LeaveEvent({ eventId }: { eventId: string }) {
  const words = useMessages().eventInvite;
  const router = useRouter();
  const leaving = useLeaveEvent(eventId, () => router.replace('/'));
  return (
    <>
      <ConfirmButton
        label={words.leave}
        variant="outline"
        title={words.leave}
        message={words.leaveQuestion}
        confirmLabel={words.confirmLeave}
        confirmVariant="destructive"
        disabled={leaving.isPending}
        onConfirm={() => leaving.mutate()}
      />
      {leaving.isError && <ErrorState error={leaving.error} />}
    </>
  );
}
