'use client';

import { isApiError } from '@missa/api-client';
import { useState } from 'react';
import { useDownloads } from '../downloads/downloads';
import { useSession } from './session';

const FAILED = 'Não foi possível sair. Verifique a conexão e tente de novo.';

/**
 * Sair da conta: apaga os downloads dela e encerra a sessão. Na web, sair exige a API,
 * porque o cookie não pode ser apagado pela página; a falha é mostrada.
 */
export function useSignOut() {
  const session = useSession();
  const downloads = useDownloads();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** `true` quando a pessoa saiu. */
  const signOut = async (): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      await downloads.clearAll();
      await session.signOut();
      return true;
    } catch (caught) {
      if (!isApiError(caught)) throw caught;
      setError(FAILED);
      return false;
    } finally {
      setPending(false);
    }
  };

  return { signOut, pending, error };
}
