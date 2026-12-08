'use client';

import { queryKeys } from '@missa/api-client';
import { memberCan } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { withShownName } from '../ministries/shown-name';
import { useApi, useMessages } from '../platform/services';
import { useSession } from '../session/session';

/**
 * O que a pessoa pode fazer nos eventos do ministério dono do evento (que pode não
 * ser o ministério selecionado). Apenas para UX: o servidor decide cada operação.
 */
export function useEventPermissions(ministryId: string | undefined) {
  const api = useApi();
  const t = useMessages();
  const session = useSession();
  const detail = useQuery({
    queryKey: queryKeys.ministry(ministryId ?? ''),
    queryFn: () => api.ministries.get(ministryId ?? ''),
    enabled: ministryId !== undefined,
  });
  const member = detail.data?.members.find((m) => m.userId === session.user?.id);
  return {
    ministryName: detail.data && withShownName(detail.data.ministry, t).name,
    isPersonalSpace: detail.data?.ministry.kind === 'personal',
    canManageEvents: memberCan(member, detail.data?.roles ?? [], 'manage_events'),
    isPending: session.status === 'loading' || detail.isPending,
    // Sem saber quem é a pessoa ou o ministério, não se pode concluir "sem permissão".
    error: session.status === 'error' ? session.error : detail.data ? null : detail.error,
    retry: () => {
      session.retry();
      // `refetch` ignora `enabled`; sem ministério conhecido não há o que buscar.
      if (ministryId !== undefined) void detail.refetch();
    },
  };
}
