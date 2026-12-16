'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { isEventEditable, seriesIdOf, type MinistryEvent } from '@missa/domain';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useActiveMinistry } from '../ministries/active-ministry';
import { useApi } from '../platform/services';
import { useSession } from '../session/session';
import { refreshOtherDates } from './refresh-other-dates';

export function useEventTransfer(event: MinistryEvent) {
  const api = useApi();
  const { user } = useSession();
  const { ministries, select } = useActiveMinistry();
  const queryClient = useQueryClient();
  const eligible = ministries.filter(({ capabilities }) => capabilities.includes('manage_events'));
  // A ocorrência de uma repetição não muda de ministério (BR43).
  const canTransfer = Boolean(
    user &&
    user.id === event.createdBy &&
    isEventEditable(event) &&
    !event.recurrenceId &&
    eligible.some(({ ministry }) => ministry.id === event.ministryId),
  );
  const destinations = canTransfer
    ? eligible
        .filter(({ ministry }) => ministry.id !== event.ministryId)
        .map(({ ministry }) => ministry)
    : [];

  const mutation = useMutation({
    mutationFn: (ministryId: string) => api.events.transfer(event.id, ministryId, event.version),
    onSuccess: async (moved) => {
      const setlist = queryClient.resetQueries({ queryKey: queryKeys.setlist(seriesIdOf(event)) });
      await queryClient.cancelQueries({ queryKey: queryKeys.event(event.id) });
      queryClient.setQueryData(queryKeys.event(event.id), moved);
      select(moved.ministryId);
      await Promise.all([
        setlist,
        refreshOtherDates(queryClient, moved),
        queryClient.invalidateQueries({ queryKey: queryKeys.events(event.ministryId) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.events(moved.ministryId) }),
      ]);
    },
    onError: (error) => {
      if (isApiError(error) && error.kind === 'conflict') {
        void queryClient.invalidateQueries({ queryKey: queryKeys.event(event.id) });
      }
    },
  });

  return { destinations, mutation };
}
