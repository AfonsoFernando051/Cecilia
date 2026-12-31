'use client';

import type { ApiClient, SessionApi } from '@missa/api-client';
import {
  createCookieSessionApi,
  createRealApiClient,
  rememberIdentity,
  type AuthorizedRequests,
} from '@missa/api-client/http';
import { createMockApiClient, mockHash, type MockApiClient } from '@missa/api-client/mock';
import {
  AppCoreProvider,
  MockControlsProvider,
  readApiMode,
  type ApiMode,
  type AppVisibility,
  type FrameScheduler,
  type MicrophoneSource,
  type PlatformServices,
  type PushDevice,
} from '@missa/app-core';
import { sha256Hex, type OfflineStore } from '@missa/sync';
import { ThemeProvider } from 'next-themes';
import { useState, type ReactNode } from 'react';
import { GoogleWebProvider, type GoogleWeb } from '../features/auth/google-web';
import { OfflineShell } from '../features/downloads/offline-shell';
import { createIndexedDbOfflineStore } from '../features/downloads/indexeddb-offline-store';
import { createLocalIdentityStore } from '../features/session/local-identity-store';
import { readCsrfToken, runExclusive } from '../features/session/web-session';
import { browserNetwork, browserVisibility, openInNewTab } from './browser-media';
import { browserFrames } from './browser-frames';
import { browserMicrophone } from './browser-microphone';
import { browserChordDiagrams } from './browser-chord-diagrams';
import { browserChordShapes } from './browser-chord-shapes';
import { browserReadingInstrument } from './browser-reading-instrument';
import { downloadFile } from './download-file';
import { createGoogleIdentityServices } from './google-identity-services';
import { tabMinistryChoice } from './tab-ministry-choice';
import { createWebPushDevice } from './web-push-device';
import { interfaceMessages, songTagsNote, type Messages } from '@missa/i18n';

interface AppProvidersProps {
  readonly nonce?: string | undefined;
  readonly children: ReactNode;
  readonly clock?: () => Date;
  /** Idioma da interface (ADR-027); sem ele, pt-BR. */
  readonly messages?: Messages | undefined;
  /** Por padrão, o de `NEXT_PUBLIC_API_MODE`, fixado no build. */
  readonly mode?: ApiMode;
  readonly mock?: MockApiClient;
  /** Substitui a sessão HTTP do modo real, em testes. */
  readonly session?: SessionApi & AuthorizedRequests;
  /**
   * O botão do Google (ADR-029). Por padrão, o de `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, que só vale
   * no modo real; sem client ID, nenhuma tela oferece o Google.
   */
  readonly google?: GoogleWeb | null | undefined;
  /** Substitui o IndexedDB, onde o modo real guarda as cópias (ADR-016), em testes. */
  readonly openOfflineStore?: (accountId: string) => OfflineStore;
  /** Substituem o microfone e a visibilidade da aba, usados pelo afinador (ADR-033), em testes. */
  readonly microphone?: MicrophoneSource;
  readonly appVisibility?: AppVisibility;
  /** Quadros da tela para a rolagem automática; os testes os avançam à mão. */
  readonly frames?: FrameScheduler;
  /** Substitui as notificações deste navegador (ADR-044), em testes. */
  readonly pushDevice?: PushDevice;
}

/** Mesma origem da web: a reescrita do Next ou o proxy encaminham para o backend. */
const API_BASE_URL = '/api/v1';

const systemClock = () => new Date();

/** Cópias no IndexedDB deste navegador, uma base por conta. */
const openInBrowser = (accountId: string) => createIndexedDbOfflineStore(accountId);

/** O navegador avisa que a conexão voltou: hora de conferir as cópias (ADR-004, RF22). */
const onBrowserReconnect = (listener: () => void) => {
  window.addEventListener('online', listener);
  return () => window.removeEventListener('online', listener);
};

const cookieSession = () =>
  createCookieSessionApi({
    baseUrl: API_BASE_URL,
    fetch: (input, init) => fetch(input, init),
    readCsrfToken,
    runExclusive,
  });

/**
 * A sessão do modo real. Quem baixou para tocar offline precisa abrir o app sem a rede: o
 * aparelho lembra quem entrou, só enquanto a pessoa não sair (ADR-017). Conta excluída leva
 * junto as cópias dela (ADR-022).
 */
function realSession(
  openCopies: (accountId: string) => OfflineStore,
  session?: SessionApi & AuthorizedRequests,
): SessionApi & AuthorizedRequests {
  return rememberIdentity(session ?? cookieSession(), createLocalIdentityStore(), {
    eraseCopies: (accountId) => openCopies(accountId).clear(),
  });
}

/** Client IDs não são segredos (ADR-012); o valor é conferido no build (`next.config.mjs`). */
function googleOf(mode: ApiMode): GoogleWeb | null {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  return mode === 'real' && clientId ? createGoogleIdentityServices(clientId) : null;
}

/** O servidor da demonstração registra a moderação com os textos do app. */
const createDemoServer = () =>
  createMockApiClient({ describeTags: (tags) => songTagsNote(tags, interfaceMessages) });

/** Raiz de composição da web: único ponto que conhece os adaptadores de dados. */
export function AppProviders({
  nonce,
  children,
  clock = systemClock,
  messages,
  mode = readApiMode(process.env.NEXT_PUBLIC_API_MODE),
  mock,
  session,
  google,
  openOfflineStore,
  microphone = browserMicrophone,
  appVisibility = browserVisibility,
  frames = browserFrames,
  pushDevice,
}: AppProvidersProps) {
  const [composition] = useState(() => {
    const server = mode === 'demo' ? (mock ?? createDemoServer()) : null;
    const openCopies = openOfflineStore ?? openInBrowser;
    const keepsCopies = mode === 'real' ? openCopies : openOfflineStore;
    const api: ApiClient = server
      ? server.client
      : createRealApiClient(realSession(openCopies, session));
    const services: PlatformServices = {
      api,
      apiMode: mode,
      clock,
      createId: () => crypto.randomUUID(),
      // O servidor confere o conteúdo com SHA-256; a demonstração, com o hash da demonstração.
      hashContent: mode === 'real' ? sha256Hex : mockHash,
      openOfflineStore: keepsCopies,
      syncTriggers: onBrowserReconnect,
      openLink: openInNewTab,
      saveFile: downloadFile,
      network: browserNetwork,
      // O afinador usa o microfone de verdade também na demonstração: não há som fictício.
      microphone,
      appVisibility,
      frames,
      // Recarregar a demonstração já a recomeça do zero.
      ministryChoice: mode === 'real' ? tabMinistryChoice : undefined,
      // A demonstração não tem serviço de push nem service worker.
      readingInstrument: browserReadingInstrument,
      chordDiagrams: browserChordDiagrams,
      chordShapes: browserChordShapes,
      pushDevice: pushDevice ?? (mode === 'real' ? createWebPushDevice() : undefined),
    };
    return {
      services,
      controls: server?.controls,
      google: google === undefined ? googleOf(mode) : google,
    };
  });

  const app = (
    <AppCoreProvider services={{ ...composition.services, messages }}>
      <GoogleWebProvider google={composition.google}>{children}</GoogleWebProvider>
    </AppCoreProvider>
  );

  return (
    <ThemeProvider nonce={nonce} attribute="class" enableSystem defaultTheme="system">
      {mode === 'real' && process.env.NODE_ENV === 'production' && <OfflineShell />}
      {/* Os controles do servidor simulado só existem na demonstração. */}
      {composition.controls ? (
        <MockControlsProvider controls={composition.controls}>{app}</MockControlsProvider>
      ) : (
        app
      )}
    </ThemeProvider>
  );
}
