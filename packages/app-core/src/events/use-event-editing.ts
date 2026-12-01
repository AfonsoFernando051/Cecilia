'use client';

import { isEventEditable, type MinistryEvent } from '@missa/domain';
import { useState } from 'react';
import { useEvent } from './queries';
import { useEventPermissions } from './use-event-permissions';

export type EventEditing =
  | { readonly state: 'loading' }
  | { readonly state: 'error'; readonly error: unknown; retry(): void }
  | { readonly state: 'forbidden' }
  | { readonly state: 'cancelled'; readonly event: MinistryEvent }
  | {
      readonly state: 'ready';
      readonly event: MinistryEvent;
      readonly ministryName: string | undefined;
      reload(): void;
    };

/**
 * Abre um evento para edição. A versão aberta fica fixa até `reload`, para que uma
 * mudança feita em outro lugar gere conflito em vez de ser sobrescrita.
 */
export function useEventEditing(eventId: string): EventEditing {
  // Sem prazo de validade: editar exige a versão atual, mesmo com o evento em cache.
  const query = useEvent(eventId, { staleTime: 0 });
  const [opened, setOpened] = useState<MinistryEvent | null>(null);
  const event = opened?.id === eventId ? opened : null;
  // Só abre com dados buscados agora; o cache pode estar desatualizado.
  if (!event && query.isFetchedAfterMount && query.data) setOpened(query.data);
  const permissions = useEventPermissions(event?.ministryId);

  if (!event) {
    if (!query.isError) return { state: 'loading' };
    const retry = () => {
      permissions.retry();
      void query.refetch();
    };
    return { state: 'error', error: query.error, retry };
  }
  if (permissions.isPending) return { state: 'loading' };
  if (permissions.error) {
    return { state: 'error', error: permissions.error, retry: permissions.retry };
  }
  if (!permissions.canManageEvents) return { state: 'forbidden' };
  if (!isEventEditable(event)) return { state: 'cancelled', event };
  return {
    state: 'ready',
    event,
    ministryName: permissions.ministryName,
    reload: () =>
      void query.refetch().then(({ data }) => {
        if (data) setOpened(data);
      }),
  };
}
