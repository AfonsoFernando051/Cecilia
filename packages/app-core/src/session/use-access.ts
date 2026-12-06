'use client';

import { useActiveMinistry } from '../ministries/active-ministry';
import { useApiMode } from '../platform/services';
import { useSession } from './session';

export type Access =
  /** `account`: modo real, em que por enquanto só a conta está ligada à API. */
  | { readonly state: 'loading' | 'ready' | 'signed-out' | 'onboarding' | 'account' }
  | { readonly state: 'error'; readonly error: unknown; readonly retry: () => void };

/**
 * Em que ponto do acesso a pessoa está. Cada app traduz o estado em navegação.
 * Falha de rede nunca é tratada como "sem sessão" ou "sem ministério".
 */
export function useAccess(): Access {
  const accountOnly = useApiMode() === 'real';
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
  if (accountOnly) return { state: 'account' };
  if (!ministries.loaded) return { state: 'loading' };
  return { state: ministries.ministries.length === 0 ? 'onboarding' : 'ready' };
}
