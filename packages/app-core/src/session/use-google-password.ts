'use client';

import { isApiError, queryKeys } from '@missa/api-client';
import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { describePasswordCreationError } from '../auth/messages';
import { useApi, useMessages } from '../platform/services';

/**
 * A primeira senha da conta criada pelo Google, para entrar também com o e-mail dela
 * (ADR-038). A conta Google vinculada confirma que a conta é de quem pede.
 */
export function useGooglePassword() {
  const t = useMessages();
  const api = useApi();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** `true` quando a senha foi criada; a explicação da recusa fica em `error`. */
  const create = async (idToken: string, password: string): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      await api.session.createPassword({ idToken, password });
      await queryClient.invalidateQueries({ queryKey: queryKeys.signInMethods });
      return true;
    } catch (caught) {
      if (!isApiError(caught)) throw caught;
      setError(describePasswordCreationError(caught, t));
      return false;
    } finally {
      setPending(false);
    }
  };

  return {
    create,
    pending,
    error,
    /** Explica uma falha anterior à API, como a do Google no aparelho. */
    fail: (caught: unknown) => setError(describePasswordCreationError(caught, t)),
    clearError: () => setError(null),
  };
}
