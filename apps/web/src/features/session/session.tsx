'use client';

import { queryKeys } from '@missa/api-client';
import type { User } from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi } from '../../providers/data-provider';

export type SessionStatus = 'loading' | 'signed-in' | 'signed-out' | 'error';

export interface Session {
  readonly user: User | null;
  readonly status: SessionStatus;
  /** Falha ao consultar a sessão quando ainda não há dados. */
  readonly error: unknown;
  retry(): void;
  signIn(email: string, password: string): Promise<User>;
  signUp(displayName: string, email: string, password: string): Promise<User>;
  signOut(): Promise<void>;
}

/** Sessão simulada. Fica só na memória da aba (decisão D2 do plano E1). */
export function useSession(): Session {
  const api = useApi();
  const queryClient = useQueryClient();
  const me = useQuery({ queryKey: queryKeys.me, queryFn: () => api.session.me() });

  const start = (user: User) => {
    queryClient.clear();
    queryClient.setQueryData(queryKeys.me, user);
    return user;
  };

  return {
    user: me.data ?? null,
    status: me.isPending
      ? 'loading'
      : me.data
        ? 'signed-in'
        : me.data === undefined && me.isError
          ? 'error'
          : 'signed-out',
    error: me.error,
    retry: () => void me.refetch(),
    signIn: async (email, password) => start(await api.session.signIn({ email, password })),
    signUp: async (displayName, email, password) =>
      start(await api.session.signUp({ displayName, email, password })),
    signOut: async () => {
      await api.session.signOut();
      queryClient.clear();
      queryClient.setQueryData(queryKeys.me, null);
    },
  };
}
