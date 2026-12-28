'use client';

import { queryKeys } from '@missa/api-client';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../platform/services';
import { useSession } from '../session/session';

/** Os eventos em que a pessoa toca como convidada, em qualquer ministério (BR62). */
export function useGuestEvents() {
  const api = useApi();
  const query = useQuery({ queryKey: queryKeys.guestEvents, queryFn: () => api.guests.mine() });
  const entries = query.data ?? [];
  return {
    events: entries.map(({ event }) => event),
    /** Quem convidou para este evento; `null` se a pessoa não é convidada dele. */
    hostOf: (eventId: string) => entries.find(({ event }) => event.id === eventId)?.host ?? null,
    isLoading: query.isLoading,
  };
}

/** O convidado sai do evento por conta própria; o mesmo link o traz de volta. */
export function useLeaveEvent(eventId: string, onLeft: () => void) {
  const api = useApi();
  const session = useSession();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.guests.remove(eventId, session.user?.id ?? ''),
    onSuccess: async () => {
      onLeft();
      await queryClient.invalidateQueries({ queryKey: queryKeys.guestEvents });
    },
  });
}
