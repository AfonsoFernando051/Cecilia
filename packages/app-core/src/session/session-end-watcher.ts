'use client';

import { queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { useApi } from '../platform/services';
import { useSwitchAccount } from './switch-account';

/** Volta à entrada quando o servidor encerra a sessão no meio do uso (ADR-013). */
export function SessionEndWatcher(): null {
  const api = useApi();
  const queryClient = useQueryClient();
  const switchAccount = useSwitchAccount();
  useEffect(
    () =>
      api.session.onEnded?.(() => {
        // Sem conta em tela não há o que encerrar.
        if (queryClient.getQueryData(queryKeys.me)) switchAccount(null);
      }),
    [api, queryClient, switchAccount],
  );
  return null;
}
