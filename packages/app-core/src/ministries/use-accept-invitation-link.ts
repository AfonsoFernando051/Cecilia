'use client';

import { queryKeys } from '@missa/api-client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useApi, useMessages } from '../platform/services';
import { useSession } from '../session/session';
import { describeInvitationError } from '../auth/messages';
import { useActiveMinistry } from './active-ministry';

export function useAcceptInvitationLink(code: string | null, onJoined: () => void) {
  const api = useApi();
  const t = useMessages();
  const session = useSession();
  const queryClient = useQueryClient();
  const { select } = useActiveMinistry();
  const attempted = useRef<string | null>(null);
  const { mutate, error } = useMutation({
    mutationFn: (value: string) => api.ministries.acceptInvitation(value),
    async onSuccess(ministry) {
      select(ministry.id);
      await queryClient.invalidateQueries({ queryKey: queryKeys.ministries });
      onJoined();
    },
  });

  const account = session.status === 'signed-in' ? session.user?.id : null;
  useEffect(() => {
    if (!code || !account) return;
    const attempt = `${account}:${code}`;
    if (attempted.current === attempt) return;
    attempted.current = attempt;
    mutate(code);
  }, [account, code, mutate]);

  return {
    status: session.status,
    error: error ? describeInvitationError(error, t) : null,
    retry: () => {
      if (code && account) mutate(code);
      else session.retry();
    },
  };
}
