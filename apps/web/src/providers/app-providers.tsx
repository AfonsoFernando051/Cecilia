'use client';

import type { ApiClient, SessionApi } from '@missa/api-client';
import {
  createCookieSessionApi,
  createRealApiClient,
  type AuthorizedRequests,
} from '@missa/api-client/http';
import { createMockApiClient, mockHash, type MockApiClient } from '@missa/api-client/mock';
import {
  AppCoreProvider,
  MockControlsProvider,
  readApiMode,
  type ApiMode,
  type PlatformServices,
} from '@missa/app-core';
import type { OfflineStore } from '@missa/sync';
import { ThemeProvider } from 'next-themes';
import { useState, type ReactNode } from 'react';
import { readCsrfToken, runExclusive } from '../features/session/web-session';

interface AppProvidersProps {
  readonly children: ReactNode;
  readonly clock?: () => Date;
  /** Por padrão, o de `NEXT_PUBLIC_API_MODE`, fixado no build. */
  readonly mode?: ApiMode;
  readonly mock?: MockApiClient;
  /** Substitui a sessão HTTP do modo real, em testes. */
  readonly session?: SessionApi & AuthorizedRequests;
  /** Onde ficam as cópias offline; sem ele, em memória. */
  readonly offlineStore?: OfflineStore;
}

/** Mesma origem da web: a reescrita do Next ou o proxy encaminham para o backend. */
const API_BASE_URL = '/api/v1';

const systemClock = () => new Date();

const cookieSession = () =>
  createCookieSessionApi({
    baseUrl: API_BASE_URL,
    fetch: (input, init) => fetch(input, init),
    readCsrfToken,
    runExclusive,
  });

/** Raiz de composição da web: único ponto que conhece os adaptadores de dados. */
export function AppProviders({
  children,
  clock = systemClock,
  mode = readApiMode(process.env.NEXT_PUBLIC_API_MODE),
  mock,
  session,
  offlineStore,
}: AppProvidersProps) {
  const [composition] = useState(() => {
    const server = mode === 'demo' ? (mock ?? createMockApiClient()) : null;
    const api: ApiClient = server ? server.client : createRealApiClient(session ?? cookieSession());
    const services: PlatformServices = {
      api,
      apiMode: mode,
      clock,
      createId: () => crypto.randomUUID(),
      hashContent: mockHash,
      offlineStore,
    };
    return { services, controls: server?.controls };
  });

  const app = <AppCoreProvider services={composition.services}>{children}</AppCoreProvider>;

  return (
    <ThemeProvider attribute="class" enableSystem defaultTheme="system">
      {/* Os controles do servidor simulado só existem na demonstração. */}
      {composition.controls ? (
        <MockControlsProvider controls={composition.controls}>{app}</MockControlsProvider>
      ) : (
        app
      )}
    </ThemeProvider>
  );
}
