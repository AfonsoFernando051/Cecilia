import type { SessionApi } from '@missa/api-client';
import { createAccountOnlyApiClient, createTokenSessionApi } from '@missa/api-client/http';
import { createMockApiClient, mockHash, type MockApiClient } from '@missa/api-client/mock';
import {
  AppCoreProvider,
  MockControlsProvider,
  readApiMode,
  type ApiMode,
  type PlatformServices,
} from '@missa/app-core';
import { useState, type ReactNode } from 'react';
import { ThemeProvider } from '../theme/theme';
import { readApiUrl } from './api-url';
import { ConfigurationProblem } from './configuration-problem';
import { createLocalId } from './create-local-id';
import { createSecureSecretStore } from './secure-secret-store';

interface MobileProvidersProps {
  readonly children: ReactNode;
  readonly clock?: () => Date;
  /** Por padrão, o de `EXPO_PUBLIC_API_MODE`, fixado no bundle. */
  readonly mode?: ApiMode;
  readonly apiUrl?: string | undefined;
  readonly mock?: MockApiClient;
  /** Substitui a sessão HTTP do modo real, em testes. */
  readonly session?: SessionApi;
}

const systemClock = () => new Date();

function httpSession(apiUrl: string | undefined): SessionApi {
  return createTokenSessionApi({
    baseUrl: readApiUrl(apiUrl, { release: !__DEV__ }),
    fetch: (input, init) => fetch(input, init),
    secrets: createSecureSecretStore(),
  });
}

/** Lança com a explicação quando falta configuração: nunca recorre ao mock. */
function compose({
  clock = systemClock,
  // O Expo só substitui acessos escritos por extenso a `process.env`.
  mode = readApiMode(process.env.EXPO_PUBLIC_API_MODE),
  apiUrl = process.env.EXPO_PUBLIC_API_URL,
  mock,
  session,
}: Omit<MobileProvidersProps, 'children'>) {
  const server = mode === 'demo' ? (mock ?? createMockApiClient()) : null;
  const services: PlatformServices = {
    api: server ? server.client : createAccountOnlyApiClient(session ?? httpSession(apiUrl)),
    apiMode: mode,
    clock,
    createId: createLocalId,
    hashContent: mockHash,
  };
  return { services, controls: server?.controls };
}

type Composition = ReturnType<typeof compose> | { readonly problem: string };

/** Raiz de composição do app: único ponto que conhece os adaptadores de dados. */
export function MobileProviders({ children, ...options }: MobileProvidersProps) {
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
      <ThemeProvider>
        <ConfigurationProblem message={composition.problem} />
      </ThemeProvider>
    );
  }

  const app = <AppCoreProvider services={composition.services}>{children}</AppCoreProvider>;
  return (
    <ThemeProvider>
      {/* Os controles do servidor simulado só existem na demonstração. */}
      {composition.controls ? (
        <MockControlsProvider controls={composition.controls}>{app}</MockControlsProvider>
      ) : (
        app
      )}
    </ThemeProvider>
  );
}
