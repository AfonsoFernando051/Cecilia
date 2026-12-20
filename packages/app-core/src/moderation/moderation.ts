'use client';

import type { Messages } from '@missa/i18n';
import { queryKeys } from '@missa/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi, useMessages } from '../platform/services';
import { useSession } from '../session/session';

export interface ModerationErrors {
  readonly reason?: string;
}

/** Apenas para UX: o servidor recusa quem não é moderador. */
export function useIsModerator(): boolean {
  return useSession().user?.isModerator ?? false;
}

export function useModerationQueue() {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.moderation,
    queryFn: () => api.moderation.queue(),
    // Envios chegam de outras pessoas; a fila é sempre buscada de novo.
    staleTime: 0,
  });
}

export function useModerationCase(songId: string) {
  const api = useApi();
  return useQuery({
    queryKey: queryKeys.moderationCase(songId),
    queryFn: () => api.moderation.get(songId),
    staleTime: 0,
  });
}

const reasonErrors = (reason: string, t: Messages): ModerationErrors =>
  reason.trim() ? {} : { reason: t.moderation.missingReason };

/** Decisões sobre uma música, com validação antes de chamar o servidor. */
export function useModerationActions(songId: string) {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [errors, setErrors] = useState<ModerationErrors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [pending, setPending] = useState(false);

  const run = async (found: ModerationErrors, action: () => Promise<void>): Promise<boolean> => {
    setErrors(found);
    if (Object.keys(found).length > 0) return false;
    setPending(true);
    setFailure(null);
    try {
      await action();
      // A decisão muda a fila, o caso, a música e o catálogo.
      await Promise.all(
        [queryKeys.moderation, queryKeys.song(songId), ['songs'], ['artists'], ['artist']].map(
          (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      );
      return true;
    } catch (caught) {
      setFailure(caught);
      return false;
    } finally {
      setPending(false);
    }
  };

  return {
    errors,
    failure,
    pending,
    approve: (versionId: string) =>
      run({}, () => api.moderation.review(songId, versionId, { kind: 'approve' })),
    reject: (versionId: string, reason: string) =>
      run(reasonErrors(reason, t), () =>
        api.moderation.review(songId, versionId, { kind: 'reject', reason }),
      ),
    takeDown: (reason: string) =>
      run(reasonErrors(reason, t), () => api.moderation.takeDown(songId, reason)),
    dismissReports: (reason: string) =>
      run(reasonErrors(reason, t), () => api.moderation.dismissReports(songId, reason)),
  };
}
