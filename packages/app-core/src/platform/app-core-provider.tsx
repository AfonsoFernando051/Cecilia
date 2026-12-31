'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { DownloadsProvider } from '../downloads/downloads';
import { ActiveMinistryProvider } from '../ministries/active-ministry';
import { ChordShapesProvider } from '../preferences/chord-shapes';
import { PreferencesProvider } from '../preferences/preferences';
import { SessionEndWatcher } from '../session/session-end-watcher';
import { ServicesProvider, type PlatformServices } from './services';

const STALE_TIME_MS = 30_000;

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // `always`: a falta de rede deve virar erro visível, não uma consulta pausada,
      // e leituras locais (downloads) precisam funcionar sem conexão.
      queries: {
        retry: false,
        staleTime: STALE_TIME_MS,
        refetchOnWindowFocus: false,
        networkMode: 'always',
      },
      mutations: { retry: false, networkMode: 'always' },
    },
  });
}

/** Estado de aplicação compartilhado por web e mobile (ADR-007). */
export function AppCoreProvider({
  services,
  children,
}: {
  services: PlatformServices;
  children: ReactNode;
}) {
  const [queryClient] = useState(createQueryClient);
  return (
    <ServicesProvider services={services}>
      <QueryClientProvider client={queryClient}>
        <ActiveMinistryProvider>
          <SessionEndWatcher />
          <PreferencesProvider>
            <ChordShapesProvider>
              <DownloadsProvider>{children}</DownloadsProvider>
            </ChordShapesProvider>
          </PreferencesProvider>
        </ActiveMinistryProvider>
      </QueryClientProvider>
    </ServicesProvider>
  );
}
