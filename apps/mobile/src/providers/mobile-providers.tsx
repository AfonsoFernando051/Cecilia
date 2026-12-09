import type { GoogleSessionApi, SessionApi } from '@missa/api-client';
import {
  createRealApiClient,
  createTokenSessionApi,
  rememberIdentity,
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
import { useState, type ReactNode } from 'react';
import { Linking, Platform } from 'react-native';
import { ThemeProvider } from '../theme/theme';
import { readApiUrl } from './api-url';
import { ConfigurationProblem } from './configuration-problem';
import { createLocalId } from './create-local-id';
import { readGoogleClientIds } from './google-config';
import { createExpoNetworkStatus } from './expo-network-status';
import { createGoogleIdentity } from './google-identity';
import { onMobileCopySync } from './mobile-copy-sync';
import { createSqliteOfflineStore } from './sqlite-offline-store';
import { createSecureAppearanceStore } from './secure-appearance-store';
import { createSecureIdentityStore } from './secure-identity-store';
import { createSecureSecretStore } from './secure-secret-store';
import { interfaceMessages, songTagsNote, type Messages } from '@missa/i18n';

interface MobileProvidersProps {
  readonly children: ReactNode;
  readonly clock?: () => Date;
  /** Idioma da interface (ADR-027); sem ele, pt-BR. */
  readonly messages?: Messages | undefined;
  /** Por padrão, o de `EXPO_PUBLIC_API_MODE`, fixado no bundle. */
  readonly mode?: ApiMode;
  readonly apiUrl?: string | undefined;
  readonly mock?: MockApiClient;
  /** Substitui a sessão HTTP do modo real, em testes. */
  readonly session?: RemoteSession;
  /** Por padrão, os de `EXPO_PUBLIC_GOOGLE_*`. Só valem no modo real. */
  readonly googleClientIds?: { webClientId?: string; iosClientId?: string } | undefined;
  readonly offlineDownloads?: boolean;
  /** Abre o armazenamento das cópias offline de uma conta; sem ele, em memória (ADR-016). */
  readonly openOfflineStore?: ((accountId: string) => OfflineStore) | undefined;
}

type RemoteSession = SessionApi & GoogleSessionApi & AuthorizedRequests;

const systemClock = () => new Date();

/** O sistema abre o app do serviço ou, sem ele, o navegador (ADR-026). */
const openOutside = async (url: string) => {
  await Linking.openURL(url);
};

function httpSession(apiUrl: string | undefined): RemoteSession {
  return createTokenSessionApi({
    baseUrl: readApiUrl(apiUrl, { release: !__DEV__ }),
    fetch: (input, init) => fetch(input, init),
    secrets: createSecureSecretStore(),
  });
}

/** `undefined` sem os client IDs: as telas não oferecem o Google (ADR-012). */
function googleSignIn(session: RemoteSession, values: MobileProvidersProps['googleClientIds']) {
  const ids = readGoogleClientIds(values ?? {}, Platform.OS);
  if (!ids) return undefined;
  const requestIdToken = createGoogleIdentity(ids);
  return async () => {
    const idToken = await requestIdToken();
    return idToken === null ? null : session.signInWithGoogle(idToken);
  };
}

/** Lança com a explicação quando falta configuração: nunca recorre ao mock. */
function compose({
  clock = systemClock,
  // O Expo só substitui acessos escritos por extenso a `process.env`.
  mode = readApiMode(process.env.EXPO_PUBLIC_API_MODE),
  apiUrl = process.env.EXPO_PUBLIC_API_URL,
  mock,
  session,
  googleClientIds = {
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID,
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID,
  },
  offlineDownloads = process.env.EXPO_PUBLIC_OFFLINE_DOWNLOADS === 'true',
  openOfflineStore,
}: Omit<MobileProvidersProps, 'children'>) {
  const shared = {
    apiMode: mode,
    clock,
    createId: createLocalId,
    hashContent: mode === 'real' ? sha256Hex : mockHash,
    openOfflineStore,
    openLink: openOutside,
    network: createExpoNetworkStatus(),
  };
  if (mode === 'demo') {
    const server =
      mock ??
      createMockApiClient({ describeTags: (tags) => songTagsNote(tags, interfaceMessages) });
    const services: PlatformServices = { ...shared, api: server.client };
    return { services, controls: server.controls };
  }
  const native = Platform.OS === 'android' || Platform.OS === 'ios';
  const localStore =
    openOfflineStore ?? (offlineDownloads && native ? createSqliteOfflineStore : undefined);
  const http = session ?? httpSession(apiUrl);
  // Conta excluída leva junto as cópias dela (ADR-022).
  const remote = localStore
    ? rememberIdentity(http, createSecureIdentityStore(), {
        eraseCopies: (accountId) => localStore(accountId).clear(),
      })
    : http;
  const services: PlatformServices = {
    ...shared,
    api: createRealApiClient(remote),
    openOfflineStore: localStore,
    ...(offlineDownloads && localStore ? { syncTriggers: onMobileCopySync } : {}),
    googleSignIn: googleSignIn(remote, googleClientIds),
  };
  return { services, controls: undefined };
}

type Composition = ReturnType<typeof compose> | { readonly problem: string };

/** Raiz de composição do app: único ponto que conhece os adaptadores de dados. */
export function MobileProviders({ children, ...options }: MobileProvidersProps) {
  const [appearanceStore] = useState(createSecureAppearanceStore);
  const [composition] = useState<Composition>(() => {
    try {
      return compose(options);
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      return { problem: error.message };
    }
  });

  if ('problem' in composition) {
    return (
      <ThemeProvider store={appearanceStore}>
        <ConfigurationProblem message={composition.problem} />
      </ThemeProvider>
    );
  }

  const app = (
    <AppCoreProvider services={{ ...composition.services, messages: options.messages }}>
      {children}
    </AppCoreProvider>
  );
  return (
    <ThemeProvider store={appearanceStore}>
      {/* Os controles do servidor simulado só existem na demonstração. */}
      {composition.controls ? (
        <MockControlsProvider controls={composition.controls}>{app}</MockControlsProvider>
      ) : (
        app
      )}
    </ThemeProvider>
  );
}
