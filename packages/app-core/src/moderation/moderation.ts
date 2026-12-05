'use client';

import { queryKeys } from '@missa/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../platform/services';
import { useSession } from '../session/session';

export interface ApprovalFields {
  readonly evidence: string;
  /** Confirmação de que cobre exibição, distribuição e uso offline (BR05). */
  readonly coversUse: boolean;
}

export interface ModerationErrors {
  readonly evidence?: string;
  readonly coversUse?: string;
  readonly reason?: string;
}

const MISSING_REASON = 'Informe o motivo.';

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

function approvalErrors({ evidence, coversUse }: ApprovalFields): ModerationErrors {
  return {
    ...(evidence.trim() ? {} : { evidence: 'Informe a evidência da autorização.' }),
    ...(coversUse ? {} : { coversUse: 'Confirme o que a autorização cobre.' }),
  };
}

const reasonErrors = (reason: string): ModerationErrors =>
  reason.trim() ? {} : { reason: MISSING_REASON };

/** Decisões sobre uma música, com validação antes de chamar o servidor. */
export function useModerationActions(songId: string) {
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
        [queryKeys.moderation, queryKeys.song(songId), ['songs']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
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
    approve: (versionId: string, fields: ApprovalFields) =>
      run(approvalErrors(fields), () =>
        api.moderation.review(songId, versionId, {
          kind: 'approve',
          evidence: fields.evidence,
          coversUse: fields.coversUse,
        }),
      ),
    reject: (versionId: string, reason: string) =>
      run(reasonErrors(reason), () =>
        api.moderation.review(songId, versionId, { kind: 'reject', reason }),
      ),
    takeDown: (reason: string) =>
      run(reasonErrors(reason), () => api.moderation.takeDown(songId, reason)),
    dismissReports: (reason: string) =>
      run(reasonErrors(reason), () => api.moderation.dismissReports(songId, reason)),
  };
}
