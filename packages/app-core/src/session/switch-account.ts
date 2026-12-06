import { queryKeys } from '@missa/api-client';
import type { User } from '@missa/domain';
import type { QueryClient } from '@tanstack/react-query';

/**
 * Troca a conta da sessão. `resetQueries` apaga os dados da conta anterior e mantém
 * os componentes já montados atualizados (um `clear()` os deixaria presos ao estado antigo).
 */
export function switchAccount(queryClient: QueryClient, user: User | null): void {
  queryClient.setQueryData(queryKeys.me, user);
  void queryClient.resetQueries({ predicate: (query) => query.queryKey[0] !== queryKeys.me[0] });
}
