'use client';

import { isApiError, queryKeys, type Page } from '@missa/api-client';
import type { PlatformRole, User } from '@missa/domain';
import type { Messages } from '@missa/i18n';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { describeError } from '../errors/describe-error';
import { useApi, useMessages } from '../platform/services';
import { useSession } from '../session/session';

const PAGE_SIZE = 20;

/** Apenas para UX: o servidor recusa quem não administra a plataforma. */
export function useIsAdmin(): boolean {
  return useSession().user?.isAdmin ?? false;
}

function describeRoleFailure(error: unknown, t: Messages): string {
  if (!isApiError(error)) return t.errors.generic.message;
  if (error.message === 'last_platform_administrator') return t.administration.lastAdministrator;
  // As mensagens comuns falam de ministério e de repertórios baixados; aqui não cabem.
  if (error.kind === 'forbidden') return t.administration.restrictedMessage;
  if (error.kind === 'network') return t.errors.offlineWithoutDownloads;
  return describeError(error, t).message;
}

/** Busca de contas e troca dos papéis globais (BR24), igual na web e no app. */
export function useUserAdministration() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const me = useSession().user;
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  const input = { query, page, pageSize: PAGE_SIZE };
  const users = useQuery({
    queryKey: queryKeys.adminUsers(input),
    queryFn: () => api.admin.searchUsers(input),
    // Contas e papéis mudam por outras pessoas; a lista é sempre buscada de novo.
    staleTime: 0,
    placeholderData: keepPreviousData,
  });

  const showMessages = (success: string | null, error: string | null) => {
    setNotice(success);
    setFailure(error);
  };

  /** Troca a conta onde ela está: reordenar a faria sumir de baixo do dedo. */
  const showChanged = (changed: User) =>
    queryClient.setQueriesData<Page<User>>({ queryKey: queryKeys.allAdminUsers }, (found) =>
      found
        ? { ...found, items: found.items.map((u) => (u.id === changed.id ? changed : u)) }
        : found,
    );

  const setRole = async (user: User, role: PlatformRole, granted: boolean): Promise<boolean> => {
    setPending(true);
    showMessages(null, null);
    try {
      const changed = await api.admin.setRole(user.id, role, granted);
      showChanged(changed);
      showMessages(t.administration.updated(changed.displayName), null);
      // Quem muda o próprio papel muda o que vê no app.
      if (changed.id === me?.id) await queryClient.invalidateQueries({ queryKey: queryKeys.me });
      return true;
    } catch (error) {
      showMessages(null, describeRoleFailure(error, t));
      return false;
    } finally {
      setPending(false);
    }
  };

  return {
    users,
    page,
    pageCount: Math.max(1, Math.ceil((users.data?.total ?? 0) / PAGE_SIZE)),
    setPage,
    search(text: string) {
      setQuery(text.trim());
      setPage(1);
      showMessages(null, null);
      // A mesma busca repetida também consulta de novo.
      void queryClient.invalidateQueries({ queryKey: queryKeys.allAdminUsers });
    },
    setRole,
    pending,
    notice,
    failure,
  };
}

export type UserAdministration = ReturnType<typeof useUserAdministration>;
