'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery } from '@tanstack/react-query';
import { useApi } from '../platform/services';

/** As repetições que ainda valem no ministério, para o calendário prever as datas (BR42). */
export function useMinistryRecurrences(ministryId: string | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.recurrences(ministryId ?? ''),
    queryFn: () => api.recurrences.list(ministryId ?? ''),
    enabled: ministryId !== undefined,
  });
}

/** A repetição de onde a ocorrência veio; sem ela, nada a buscar. */
export function useRecurrence(recurrenceId: string | null | undefined) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.recurrence(recurrenceId ?? ''),
    queryFn: () => api.recurrences.get(recurrenceId ?? ''),
    enabled: Boolean(recurrenceId),
  });
}
