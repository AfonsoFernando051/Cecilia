'use client';

import type { ApiClient } from '@missa/api-client';
import { createMockApiClient, type MockApiClient, type MockControls } from '@missa/api-client/mock';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, use, useState, type ReactNode } from 'react';

const DataContext = createContext<MockApiClient | null>(null);

/**
 * Composition root dos dados. Único ponto que conhece o adaptador mock;
 * em E2 troca-se por um cliente HTTP sem alterar telas.
 */
export function DataProvider({ children, mock }: { children: ReactNode; mock?: MockApiClient }) {
  const [value] = useState(() => mock ?? createMockApiClient());
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          // `always`: a falta de rede deve virar erro visível, não uma consulta pausada,
          // e leituras locais (downloads) precisam funcionar sem conexão.
          queries: {
            retry: false,
            staleTime: 30_000,
            refetchOnWindowFocus: false,
            networkMode: 'always',
          },
          mutations: { retry: false, networkMode: 'always' },
        },
      }),
  );
  return (
    <DataContext value={value}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </DataContext>
  );
}

function useMock(): MockApiClient {
  const value = use(DataContext);
  if (!value) throw new Error('DataProvider ausente');
  return value;
}

export const useApi = (): ApiClient => useMock().client;

/** Controles do servidor simulado, usados apenas pelas ferramentas do protótipo. */
export const useMockControls = (): MockControls => useMock().controls;
