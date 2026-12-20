'use client';

import { useMessages, usePushDevice } from '../platform/services';
import { isApiError } from '@missa/api-client';
import { useState } from 'react';
import { useDownloads } from '../downloads/downloads';
import { useSession } from './session';

/**
 * Sair da conta: apaga os downloads dela, encerra a sessão e faz o navegador esquecer os avisos.
 * Na web, sair exige a API, porque o cookie não pode ser apagado pela página; a falha é mostrada.
 */
export function useSignOut() {
  const t = useMessages();
  const session = useSession();
  const downloads = useDownloads();
  const device = usePushDevice();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** `true` quando a pessoa saiu. */
  const signOut = async (): Promise<boolean> => {
    setPending(true);
    setError(null);
    try {
      await downloads.clearAll();
      await session.signOut();
      // O servidor já desfez a ativação. O navegador pode falhar ou nunca responder, e nem por isso
      // prende a pessoa aqui.
      void device?.forget?.().catch(() => undefined);
      return true;
    } catch (caught) {
      if (!isApiError(caught)) throw caught;
      setError(t.account.signOutFailed);
      return false;
    } finally {
      setPending(false);
    }
  };

  return { signOut, pending, error };
}
