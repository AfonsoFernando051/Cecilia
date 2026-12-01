'use client';

import { queryKeys } from '@missa/api-client';
import { memberCan } from '@missa/domain';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';
import { useSession } from '../session/session';

/**
 * O que a pessoa pode fazer nos eventos do ministério dono do evento (que pode não
 * ser o ministério selecionado). Apenas para UX: o servidor decide cada operação.
 */
export function useEventPermissions(ministryId: string) {
  const api = useApi();
  const { user } = useSession();
  const detail = useQuery({
    queryKey: queryKeys.ministry(ministryId),
    queryFn: () => api.ministries.get(ministryId),
  });
  const member = detail.data?.members.find((m) => m.userId === user?.id);
  return {
    ministryName: detail.data?.ministry.name,
    canManageEvents: memberCan(member, detail.data?.roles ?? [], 'manage_events'),
  };
}
