'use client';

import { queryKeys } from '@missa/api-client';
import type { User } from '@missa/domain';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useApi, useGoogleSignIn } from '../platform/services';
import { switchAccount } from './switch-account';

export type SessionStatus = 'loading' | 'signed-in' | 'signed-out' | 'error';

export interface Session {
  readonly user: User | null;
  readonly status: SessionStatus;
  /** Falha ao consultar a sessão quando ainda não há dados. */
  readonly error: unknown;
  retry(): void;
  signIn(email: string, password: string): Promise<User>;
  signUp(displayName: string, email: string, password: string): Promise<User>;
  /** `null` onde não há entrada com Google. A chamada resolve `null` se a pessoa desistir. */
  readonly signInWithGoogle: (() => Promise<User | null>) | null;
  signOut(): Promise<void>;
}

/** Sessão da conta, simulada ou real conforme o modo da API. */
export function useSession(): Session {
  const api = useApi();
  const queryClient = useQueryClient();
  const google = useGoogleSignIn();
  const me = useQuery({ queryKey: queryKeys.me, queryFn: () => api.session.me() });

  const start = (user: User) => {
    switchAccount(queryClient, user);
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
    signInWithGoogle: google
      ? async () => {
          const user = await google();
          return user && start(user);
        }
      : null,
    signOut: async () => {
      await api.session.signOut();
      switchAccount(queryClient, null);
    },
  };
}
