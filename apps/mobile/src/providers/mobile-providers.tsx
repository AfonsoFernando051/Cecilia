import type { SessionApi } from '@missa/api-client';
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
  type AppVisibility,
  type FrameScheduler,
  type MicrophoneSource,
  type PlatformServices,
  type PushDevice,
} from '@missa/app-core';
import { sha256Hex, type OfflineStore } from '@missa/sync';
import { useState, type ReactNode } from 'react';
import { Linking, Platform } from 'react-native';
import { ReferenceA4StoreProvider } from '../features/tuner/reference-a4';
import { MetronomePlayerProvider } from '../features/metronome/metronome-player';
import { NotePlayerProvider } from '../features/vocal/note-player';
import { VocalSettingsProvider } from '../features/vocal/vocal-settings';
import { ThemeProvider } from '../theme/theme';
import { readApiUrl } from './api-url';
import { createAppStateVisibility } from './app-state-visibility';
import { ConfigurationProblem } from './configuration-problem';
import { createLocalId } from './create-local-id';
import { readGoogleClientIds } from './google-config';
import { createExpoMicrophone } from './expo-microphone';
import { nativeFrames } from './native-frames';
import { createExpoNetworkStatus } from './expo-network-status';
import { createExpoPushDevice } from './expo-push-device';
import { createGoogleIdentity } from './google-identity';
import { onMobileCopySync } from './mobile-copy-sync';
import { createSqliteOfflineStore } from './sqlite-offline-store';
import { createSecureAppearanceStore } from './secure-appearance-store';
import { chordShapesStorage } from './chord-shapes-storage';
import { createSecureReadingInstrumentStore } from './secure-reading-instrument-store';
import { createSecureReferenceA4Store } from './secure-reference-a4-store';
import { createSecureVocalSettingsStore } from './secure-vocal-settings-store';
import { createExpoMetronomePlayer } from './expo-metronome-player';
import { createExpoNotePlayer } from './expo-note-player';
import { createSecureIdentityStore } from './secure-identity-store';
import { shareFile } from './share-file';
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
  /** Substituem o microfone e o `AppState`, usados pelo afinador (ADR-033), em testes de tela. */
  readonly microphone?: MicrophoneSource | undefined;
  readonly appVisibility?: AppVisibility | undefined;
  /** Quadros da tela para a rolagem automática; os testes os avançam à mão. */
  readonly frames?: FrameScheduler | undefined;
  /** Substitui as notificações do aparelho (ADR-044), em testes de tela do modo real. */
  readonly pushDevice?: PushDevice | undefined;
}

type RemoteSession = SessionApi & AuthorizedRequests;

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
function googleIdentity(values: MobileProvidersProps['googleClientIds']) {
  const ids = readGoogleClientIds(values ?? {}, Platform.OS);
  return ids ? createGoogleIdentity(ids) : undefined;
}

/**
 * O microfone do aparelho e o app à vista, pelo `AppState`. Nascem juntos porque o diálogo de
 * permissão do microfone não pode contar como segundo plano.
 */
function deviceMicrophone() {
  const { visibility, whileSystemAsks } = createAppStateVisibility();
  return { microphone: createExpoMicrophone({ whileSystemAsks }), appVisibility: visibility };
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
  microphone,
  appVisibility,
  frames = nativeFrames,
  pushDevice,
  messages = interfaceMessages,
}: Omit<MobileProvidersProps, 'children'>) {
  const device = deviceMicrophone();
  const shared = {
    apiMode: mode,
    clock,
    createId: createLocalId,
    hashContent: mode === 'real' ? sha256Hex : mockHash,
    openOfflineStore,
    openLink: openOutside,
    network: createExpoNetworkStatus(),
    // O afinador usa o microfone de verdade também na demonstração: não há som fictício.
    microphone: microphone ?? device.microphone,
    appVisibility: appVisibility ?? device.appVisibility,
    frames,
    readingInstrument: createSecureReadingInstrumentStore(),
    chordShapes: chordShapesStorage,
    // Na demonstração, só o de mentira dos testes: lá não há serviço de push (ADR-044).
    pushDevice,
  };
  if (mode === 'demo') {
    const server =
      mock ??
      createMockApiClient({ describeTags: (tags) => songTagsNote(tags, interfaceMessages) });
    const services: PlatformServices = { ...shared, api: server.client };
    return { services, controls: server.controls };
  }
  const os = Platform.OS === 'android' || Platform.OS === 'ios' ? Platform.OS : null;
  const native = os !== null;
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
    ...(native ? { saveFile: shareFile } : {}),
    pushDevice: pushDevice ?? (os ? createExpoPushDevice({ os, messages }) : undefined),
    openOfflineStore: localStore,
    ...(offlineDownloads && localStore ? { syncTriggers: onMobileCopySync } : {}),
    googleIdentity: googleIdentity(googleClientIds),
  };
  return { services, controls: undefined };
}

type Composition = ReturnType<typeof compose> | { readonly problem: string };

/** Raiz de composição do app: único ponto que conhece os adaptadores de dados. */
export function MobileProviders({ children, ...options }: MobileProvidersProps) {
  const [appearanceStore] = useState(createSecureAppearanceStore);
  const [referenceA4Store] = useState(createSecureReferenceA4Store);
  const [vocalSettingsStore] = useState(createSecureVocalSettingsStore);
  const [notePlayer] = useState(createExpoNotePlayer);
  const [metronomePlayer] = useState(createExpoMetronomePlayer);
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
      <ReferenceA4StoreProvider store={referenceA4Store}>
        <VocalSettingsProvider store={vocalSettingsStore}>
          <NotePlayerProvider player={notePlayer}>
            <MetronomePlayerProvider player={metronomePlayer}>{children}</MetronomePlayerProvider>
          </NotePlayerProvider>
        </VocalSettingsProvider>
      </ReferenceA4StoreProvider>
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
