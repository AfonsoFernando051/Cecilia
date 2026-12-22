import { queryKeys } from '@missa/api-client';
import type { User } from '@missa/domain';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';
import { useSelectMinistry } from '../ministries/active-ministry';

/**
 * Troca a conta da sessão. `resetQueries` apaga os dados da conta anterior e mantém
 * os componentes já montados atualizados (um `clear()` os deixaria presos ao estado antigo).
 * A escolha do ministério é da sessão: quem entra começa no "Meu espaço" (BR20).
 */
export function useSwitchAccount(): (user: User | null) => void {
  const queryClient = useQueryClient();
  const selectMinistry = useSelectMinistry();
  return useCallback(
    (user) => {
      selectMinistry(null);
      queryClient.setQueryData(queryKeys.me, user);
      void queryClient.resetQueries({
        predicate: (query) => query.queryKey[0] !== queryKeys.me[0],
      });
    },
    [queryClient, selectMinistry],
  );
}
