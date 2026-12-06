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
import { sha256Hex, type OfflineStore } from '@missa/sync';
import { ThemeProvider } from 'next-themes';
import { useState, type ReactNode } from 'react';
import { createIndexedDbOfflineStore } from '../features/downloads/indexeddb-offline-store';
import { readCsrfToken, runExclusive } from '../features/session/web-session';

interface AppProvidersProps {
  readonly children: ReactNode;
  readonly clock?: () => Date;
  /** Por padrão, o de `NEXT_PUBLIC_API_MODE`, fixado no build. */
  readonly mode?: ApiMode;
  readonly mock?: MockApiClient;
  /** Substitui a sessão HTTP do modo real, em testes. */
  readonly session?: SessionApi & AuthorizedRequests;
  /**
   * Liga os downloads no modo real, com as cópias no IndexedDB do navegador (ADR-016). Por
   * padrão, o de `NEXT_PUBLIC_OFFLINE_DOWNLOADS`, fixado no build: fica desligado até o
   * aceite em modo avião passar.
   */
  readonly offlineDownloads?: boolean;
  /** Substitui o IndexedDB como lugar das cópias, em testes. */
  readonly openOfflineStore?: (accountId: string) => OfflineStore;
}

/** Mesma origem da web: a reescrita do Next ou o proxy encaminham para o backend. */
const API_BASE_URL = '/api/v1';

const systemClock = () => new Date();

/** Cópias no IndexedDB deste navegador, uma base por conta. */
const openInBrowser = (accountId: string) => createIndexedDbOfflineStore(accountId);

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
  offlineDownloads = process.env.NEXT_PUBLIC_OFFLINE_DOWNLOADS === 'true',
  openOfflineStore,
}: AppProvidersProps) {
  const [composition] = useState(() => {
    const server = mode === 'demo' ? (mock ?? createMockApiClient()) : null;
    const api: ApiClient = server ? server.client : createRealApiClient(session ?? cookieSession());
    const services: PlatformServices = {
      api,
      apiMode: mode,
      clock,
      createId: () => crypto.randomUUID(),
      // O servidor confere o conteúdo com SHA-256; a demonstração, com o hash do protótipo.
      hashContent: mode === 'real' ? sha256Hex : mockHash,
      openOfflineStore:
        openOfflineStore ?? (offlineDownloads && mode === 'real' ? openInBrowser : undefined),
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
