'use client';

import { useActiveMinistry } from '../ministries/active-ministry';
import { useSession } from './session';

export type Access =
  | { readonly state: 'loading' | 'ready' | 'signed-out' | 'onboarding' }
  | { readonly state: 'error'; readonly error: unknown; readonly retry: () => void };

/**
 * Em que ponto do acesso a pessoa está. Cada app traduz o estado em navegação.
 * Falha de rede nunca é tratada como "sem sessão" ou "sem ministério".
 */
export function useAccess(): Access {
  const session = useSession();
  const ministries = useActiveMinistry();

  if (session.status === 'signed-out') return { state: 'signed-out' };
  const failure =
    session.status === 'error'
      ? session.error
      : session.status === 'signed-in' && !ministries.loaded
        ? ministries.error
        : null;
  if (failure) {
    const retry = () => {
      session.retry();
      ministries.retry();
    };
    return { state: 'error', error: failure, retry };
  }
  if (session.status === 'loading') return { state: 'loading' };
  if (!ministries.loaded) return { state: 'loading' };
  return { state: ministries.ministries.length === 0 ? 'onboarding' : 'ready' };
}
