'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { describeGoogleLinkError } from '../auth/messages';
import { useApi, useGoogleIdentity, useMessages } from '../platform/services';

/**
 * Vincular uma conta Google à conta da sessão, para entrar também por ela (ADR-029). A
 * senha prova que a conta é de quem pede; o token, que a conta Google também.
 */
export function useGoogleLink() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const identity = useGoogleIdentity();
  const methods = useQuery({
    queryKey: queryKeys.signInMethods,
    queryFn: () => api.session.signInMethods(),
  });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** `true` quando o vínculo foi feito; a explicação da recusa fica em `error`. */
  const link = async (idToken: string, password: string): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      await api.session.linkGoogle({ idToken, password });
      await queryClient.invalidateQueries({ queryKey: queryKeys.signInMethods });
      return true;
    } catch (caught) {
      if (!isApiError(caught)) throw caught;
      setError(describeGoogleLinkError(caught, t));
      return false;
    } finally {
      setPending(false);
    }
  };

  return {
    loading: methods.isPending,
    /** A consulta falhou (rede, por exemplo) e não há como saber. */
    unknown: methods.isError && methods.data === undefined,
    linked: methods.data?.google ?? false,
    hasPassword: methods.data?.password ?? false,
    link,
    /** Pede o token ao Google, onde a plataforma o faz sob demanda; `null` na web. */
    requestCredential: identity ?? null,
    pending,
    error,
    clearError: () => setError(null),
  };
}
