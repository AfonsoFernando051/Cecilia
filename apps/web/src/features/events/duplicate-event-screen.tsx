'use client';

import { ApiError } from '@missa/api-client';
import { duplicateEventValues, useEvent, useEventPermissions, useMessages } from '@missa/app-core';
import type { MinistryEvent } from '@missa/domain';
import { useRouter } from 'next/navigation';
import { PageHeader } from '../../components/page-header';
import { ErrorState, LoadingState } from '../../components/states';
import { EventForm } from './event-form';

/** Cria outro evento a partir de um que já existe, no mesmo ministério (BR61). */
export function DuplicateEventScreen({ sourceEventId }: { sourceEventId: string }) {
  const t = useMessages();
  const source = useEvent(sourceEventId);
  if (source.isPending) return <LoadingState label={t.events.loading} />;
  if (source.isError) {
    return <ErrorState error={source.error} onRetry={() => void source.refetch()} />;
  }
  return <DuplicateForm source={source.data} />;
}

function DuplicateForm({ source }: { source: MinistryEvent }) {
  const t = useMessages();
  const router = useRouter();
  const permissions = useEventPermissions(source.ministryId);
  if (permissions.error) {
    return <ErrorState error={permissions.error} onRetry={permissions.retry} />;
  }
  if (permissions.isPending) return <LoadingState label={t.events.loading} />;
  if (!permissions.canManageEvents) return <ErrorState error={new ApiError('forbidden')} />;
  // O repertório segue os momentos do tipo: só entra num evento do mesmo tipo (RF29).
  const createdPath = ({ id, type }: MinistryEvent) =>
    type === source.type ? `/events/${id}?from=${encodeURIComponent(source.id)}` : `/events/${id}`;
  return (
    <>
      <PageHeader eyebrow={permissions.ministryName ?? ''} title={t.events.duplicate.action} />
      <div className="notice mb-4">
        <p className="font-semibold">{t.events.duplicate.copyOf(source.title)}</p>
        <p>{t.events.duplicate.hint}</p>
        <p>{t.events.duplicate.typeNotice(t.eventTypes[source.type].toLowerCase())}</p>
      </div>
      <EventForm
        target={{ kind: 'new', ministryId: source.ministryId }}
        initial={duplicateEventValues(source)}
        submitLabel={t.events.create}
        pendingLabel={t.events.creating}
        onSaved={(created) => router.push(createdPath(created))}
      />
    </>
  );
}
